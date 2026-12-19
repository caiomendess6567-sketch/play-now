// Xbox Cloud Gaming — server-side calls (Microsoft sign-in, Xbox Live tokens, xCloud session API,
// public Game Pass catalogue). Adapted from XStreaming (github.com/Geocld/XStreaming, AGPL-3.0):
// src/xal/msal.ts and src/xCloud/index.ts. Pure fetch so it runs in the Worker and in tests.
// Nothing here logs or stores tokens; the browser keeps the user's refresh token.

/** Public client id used by XStreaming's Microsoft device-code sign-in (Xbox app family). */
export const MSAL_CLIENT_ID = "1f907974-e22b-4810-a9de-d9647380c97e";
const MSAL_SCOPE = "xboxlive.signin openid profile offline_access";
const TIMEOUT = 15_000;

export const DEFAULT_MARKET = "BR";
export const DEFAULT_LANGUAGE = "pt-BR";

export class XboxError extends Error {
  constructor(
    message: string,
    readonly code: "pending" | "expired" | "denied" | "auth" | "no-xcloud" | "http" | "invalid",
    readonly status?: number,
  ) {
    super(message);
  }
}

async function request(url: string, init: RequestInit & { timeout?: number } = {}): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeout ?? TIMEOUT);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function json<T>(res: Response, what: string): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new XboxError(`${what}: ${res.status} ${body.slice(0, 160)}`, res.status === 401 || res.status === 403 ? "auth" : "http", res.status);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

const form = (data: Record<string, string>) => ({
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(data).toString(),
});

/* ---------- Microsoft account (device code) ---------- */

export interface DeviceCode {
  userCode: string;
  deviceCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
}

export async function startDeviceCode(): Promise<DeviceCode> {
  const res = await request(
    "https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode",
    form({ client_id: MSAL_CLIENT_ID, scope: MSAL_SCOPE }),
  );
  const d = await json<{ user_code: string; device_code: string; verification_uri: string; expires_in: number; interval: number }>(res, "devicecode");
  return { userCode: d.user_code, deviceCode: d.device_code, verificationUri: d.verification_uri, expiresIn: d.expires_in, interval: d.interval };
}

interface MsToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

/** One poll of the device-code grant. Throws XboxError("pending") while the user hasn't finished. */
export async function pollDeviceCode(deviceCode: string): Promise<MsToken> {
  const res = await request(
    "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
    form({ grant_type: "urn:ietf:params:oauth:grant-type:device_code", client_id: MSAL_CLIENT_ID, device_code: deviceCode }),
  );
  const body = (await res.json().catch(() => ({}))) as Partial<MsToken> & { error?: string };
  if (res.ok && body.access_token && body.refresh_token) return body as MsToken;
  if (body.error === "authorization_pending" || body.error === "slow_down") throw new XboxError("pending", "pending");
  if (body.error === "expired_token") throw new XboxError("O código expirou.", "expired");
  if (body.error === "authorization_declined" || body.error === "access_denied") throw new XboxError("Login recusado.", "denied");
  throw new XboxError(`token: ${res.status} ${body.error ?? ""}`, "http", res.status);
}

export async function refreshMsToken(refreshToken: string): Promise<MsToken> {
  const res = await request(
    "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
    form({ client_id: MSAL_CLIENT_ID, grant_type: "refresh_token", refresh_token: refreshToken, scope: MSAL_SCOPE }),
  );
  if (res.status === 400 || res.status === 401) throw new XboxError("Sessão Microsoft expirada. Entre de novo.", "auth", res.status);
  return json<MsToken>(res, "refresh");
}

/** Long-lived "transfer" token the xCloud session asks for when it is ready to connect. */
export async function getTransferToken(refreshToken: string): Promise<string> {
  const res = await request(
    "https://login.live.com/oauth20_token.srf",
    form({
      client_id: MSAL_CLIENT_ID,
      scope: "service::http://Passport.NET/purpose::PURPOSE_XBOX_CLOUD_CONSOLE_TRANSFER_TOKEN",
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  );
  const d = await json<{ access_token: string }>(res, "transfer-token");
  return d.access_token;
}

/* ---------- Xbox Live ---------- */

interface XblToken {
  Token: string;
  NotAfter: string;
  DisplayClaims?: { xui?: { uhs?: string; gtg?: string; xid?: string }[] };
}

const XBL_HEADERS = {
  "x-xbl-contract-version": "1",
  "Cache-Control": "no-cache",
  "Content-Type": "application/json",
  Origin: "https://www.xbox.com",
  Referer: "https://www.xbox.com/",
};

export async function xboxUserToken(msAccessToken: string): Promise<XblToken> {
  const res = await request("https://user.auth.xboxlive.com/user/authenticate", {
    method: "POST",
    headers: XBL_HEADERS,
    body: JSON.stringify({
      Properties: { AuthMethod: "RPS", RpsTicket: `d=${msAccessToken}`, SiteName: "user.auth.xboxlive.com" },
      RelyingParty: "http://auth.xboxlive.com",
      TokenType: "JWT",
    }),
  });
  return json<XblToken>(res, "user.auth");
}

export async function xsts(userToken: string, relyingParty: "http://gssv.xboxlive.com/" | "http://xboxlive.com"): Promise<XblToken> {
  const res = await request("https://xsts.auth.xboxlive.com/xsts/authorize", {
    method: "POST",
    headers: XBL_HEADERS,
    body: JSON.stringify({ Properties: { SandboxId: "RETAIL", UserTokens: [userToken] }, RelyingParty: relyingParty, TokenType: "JWT" }),
  });
  if (res.status === 401) {
    const body = (await res.json().catch(() => ({}))) as { XErr?: number };
    // 2148916233 = no Xbox profile yet; 2148916238 = child account needs family consent.
    const msg =
      body.XErr === 2148916233
        ? "Esta conta Microsoft ainda não tem um perfil Xbox. Crie um em xbox.com e tente de novo."
        : body.XErr === 2148916238
          ? "Conta infantil: um responsável precisa liberar o Xbox Live para esta conta."
          : "O Xbox Live recusou esta conta.";
    throw new XboxError(msg, "auth", 401);
  }
  return json<XblToken>(res, "xsts");
}

/* ---------- xCloud streaming token ---------- */

export interface XcloudRegion {
  name: string;
  baseUri: string;
  isDefault: boolean;
}

export interface XcloudLogin {
  gsToken: string;
  expiresAt: number;
  market: string;
  offering: "xgpuweb" | "xgpuwebf2p";
  regions: XcloudRegion[];
}

async function streamLogin(gssvToken: string, offering: "xgpuweb" | "xgpuwebf2p"): Promise<XcloudLogin> {
  const res = await request(`https://${offering}.gssv-play-prod.xboxlive.com/v2/login/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store, must-revalidate, no-cache", "x-gssv-client": "XboxComBrowser" },
    body: JSON.stringify({ token: gssvToken, offeringId: offering }),
  });
  const d = await json<{
    gsToken: string;
    durationInSeconds: number;
    market: string;
    offeringSettings?: { regions?: { name: string; baseUri: string; isDefault?: boolean }[] };
  }>(res, `login/${offering}`);
  return {
    gsToken: d.gsToken,
    expiresAt: Date.now() + (d.durationInSeconds || 3600) * 1000,
    market: d.market,
    offering,
    regions: (d.offeringSettings?.regions ?? []).map((r) => ({ name: r.name, baseUri: r.baseUri, isDefault: !!r.isDefault })),
  };
}

export interface XboxSession {
  refreshToken: string;
  gamertag: string | null;
  xcloud: XcloudLogin;
}

/** Full chain: refresh → Xbox user token → XSTS (gssv) → xCloud login. */
export async function signInWithRefreshToken(refreshToken: string): Promise<XboxSession> {
  const ms = await refreshMsToken(refreshToken);
  const user = await xboxUserToken(ms.access_token);
  const [gssv, web] = await Promise.all([xsts(user.Token, "http://gssv.xboxlive.com/"), xsts(user.Token, "http://xboxlive.com").catch(() => null)]);
  let xcloud: XcloudLogin;
  try {
    xcloud = await streamLogin(gssv.Token, "xgpuweb");
  } catch {
    try {
      xcloud = await streamLogin(gssv.Token, "xgpuwebf2p");
    } catch {
      throw new XboxError(
        "Esta conta não tem acesso ao Xbox Cloud Gaming. É preciso uma assinatura Game Pass com jogos na nuvem, em um país atendido.",
        "no-xcloud",
      );
    }
  }
  return {
    refreshToken: ms.refresh_token || refreshToken,
    gamertag: web?.DisplayClaims?.xui?.[0]?.gtg ?? gssv.DisplayClaims?.xui?.[0]?.gtg ?? null,
    xcloud,
  };
}

/* ---------- xCloud session API (proxied for the browser) ---------- */

const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.gssv-play-prod(-[a-z0-9]+)?\.xboxlive\.com$/;
const SESSION_RE = /^v5\/sessions\/cloud\/[A-Za-z0-9-]+$/;

export function assertXcloudHost(baseUri: string): URL {
  let url: URL;
  try {
    url = new URL(baseUri);
  } catch {
    throw new XboxError("Endereço do xCloud inválido.", "invalid");
  }
  if (url.protocol !== "https:" || !HOST_RE.test(url.hostname)) throw new XboxError("Endereço do xCloud não permitido.", "invalid");
  return url;
}

/** Client OS reported to xCloud when a session starts; the service picks the stream resolution from it. */
export type StreamOsName = "windows" | "android" | "tizen";

export type XcloudOp =
  | { op: "titles" }
  | { op: "mru" }
  | { op: "play"; titleId: string; locale: string; osName?: StreamOsName | undefined }
  | { op: "waittime"; titleId: string }
  | { op: "state" | "configuration" | "sdp-get" | "ice-get" | "keepalive" | "stop"; sessionPath: string }
  | { op: "sdp-post"; sessionPath: string; sdp: string }
  | { op: "ice-post"; sessionPath: string; candidates: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null }[] }
  | { op: "connect"; sessionPath: string; userToken: string };

function deviceInfo(): string {
  return JSON.stringify({
    appInfo: { env: { clientAppId: "www.xbox.com", clientAppType: "browser", clientAppVersion: "29.9.35", clientSdkVersion: "10.6.8", httpEnvironment: "prod", sdkInstallId: "" } },
    dev: {
      hw: { make: "Microsoft", model: "unknown", platformType: "desktop", sdktype: "web" },
      os: { name: "windows", ver: "22631.2715", platform: "desktop" },
      displayInfo: { dimensions: { widthInPixels: 1920, heightInPixels: 1080 }, pixelDensity: { dpiX: 1, dpiY: 1 } },
      browser: { browserName: "chrome", browserVersion: "131.0" },
    },
  });
}

const SDP_CONFIG = {
  chatConfiguration: { bytesPerSample: 2, expectedClipDurationMs: 20, format: { codec: "opus", container: "webm" }, numChannels: 1, sampleFrequencyHz: 24000 },
  chat: { minVersion: 1, maxVersion: 1 },
  control: { minVersion: 1, maxVersion: 3 },
  input: { minVersion: 1, maxVersion: 8 },
  message: { minVersion: 1, maxVersion: 1 },
};

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Executes one whitelisted xCloud call. Returns the parsed JSON body (or null for empty bodies). */
export async function xcloudCall(baseUri: string, gsToken: string, call: XcloudOp): Promise<{ status: number; body: Json }> {
  const base = assertXcloudHost(baseUri).origin;
  const auth = { Authorization: `Bearer ${gsToken}`, "Content-Type": "application/json", Accept: "application/json" };
  const session = (p: string, res = "") => {
    if (!SESSION_RE.test(p)) throw new XboxError("Sessão inválida.", "invalid");
    return `${base}/${p}${res ? `/${res}` : ""}`;
  };
  let url: string;
  let init: RequestInit;
  switch (call.op) {
    case "titles":
      url = `${base}/v2/titles`;
      init = { headers: auth };
      break;
    case "mru":
      url = `${base}/v2/titles/mru?mr=25`;
      init = { headers: auth };
      break;
    case "waittime":
      url = `${base}/v1/waittime/${encodeURIComponent(call.titleId)}`;
      init = { headers: auth };
      break;
    case "play":
      url = `${base}/v5/sessions/cloud/play`;
      init = {
        method: "POST",
        headers: { ...auth, "X-MS-Device-Info": deviceInfo() },
        body: JSON.stringify({
          clientSessionId: "",
          titleId: call.titleId,
          systemUpdateGroup: "",
          settings: {
            nanoVersion: "V3;WebrtcTransport.dll",
            enableTextToSpeech: false,
            highContrast: 0,
            locale: call.locale,
            useIceConnection: false,
            timezoneOffsetMinutes: 120,
            sdkType: "web",
            // "windows" is the approved default; other values only when the user picks another resolution.
            osName: call.osName ?? "windows",
          },
          serverId: "",
          fallbackRegionNames: [],
        }),
      };
      break;
    case "state":
    case "configuration":
      url = session(call.sessionPath, call.op);
      init = { headers: auth };
      break;
    case "sdp-get":
      url = session(call.sessionPath, "sdp");
      init = { headers: auth };
      break;
    case "ice-get":
      url = session(call.sessionPath, "ice");
      init = { headers: auth };
      break;
    case "sdp-post":
      url = session(call.sessionPath, "sdp");
      init = { method: "POST", headers: auth, body: JSON.stringify({ messageType: "offer", sdp: call.sdp, configuration: SDP_CONFIG }) };
      break;
    case "ice-post":
      url = session(call.sessionPath, "ice");
      init = { method: "POST", headers: auth, body: JSON.stringify({ messageType: "iceCandidate", candidate: call.candidates }) };
      break;
    case "keepalive":
      url = session(call.sessionPath, "keepalive");
      init = { method: "POST", headers: auth, body: "{}" };
      break;
    case "connect":
      url = session(call.sessionPath, "connect");
      init = { method: "POST", headers: auth, body: JSON.stringify({ userToken: call.userToken }) };
      break;
    case "stop":
      url = session(call.sessionPath);
      init = { method: "DELETE", headers: auth };
      break;
  }
  const res = await request(url, init);
  const text = await res.text();
  let body: Json = null;
  if (text) {
    try {
      body = JSON.parse(text) as Json;
    } catch {
      body = text.slice(0, 500);
    }
  }
  return { status: res.status, body };
}

/* ---------- Public Game Pass cloud catalogue ---------- */

/** "Todos os jogos" list used by xbox.com/play — every entry is a cloud-streamable product. */
const CLOUD_SIGL = "29a81209-df6f-41fd-a528-2ae6b91f719c";

export interface XcloudCatalogItem {
  productId: string;
  titleId: string;
  title: string;
  publisher: string;
  poster: string | null;
  tile: string | null;
  categories: string[];
}

export interface XcloudProductDetail extends XcloudCatalogItem {
  description: string;
  developer: string;
  hero: string | null;
  titledHero: string | null;
  screenshots: string[];
  attributes: { name: string; label: string }[];
  rating: string | null;
}

const img = (o: unknown): string | null => {
  const url = (o as { URL?: string } | undefined)?.URL;
  return url ? (url.startsWith("//") ? `https:${url}` : url) : null;
};

async function products(ids: string[], hydration: "RemoteLowJade0" | "RemoteHighSapphire0", market: string, language: string) {
  const out: Record<string, Record<string, unknown>> = {};
  for (let i = 0; i < ids.length; i += 100) {
    const res = await request(`https://catalog.gamepass.com/v3/products?market=${market}&language=${language}&hydration=${hydration}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "ms-cv": "0", "calling-app-name": "Xbox Cloud Gaming Web", "calling-app-version": "24.17.63" },
      body: JSON.stringify({ Products: ids.slice(i, i + 100) }),
      timeout: 25_000,
    });
    const d = await json<{ Products?: Record<string, Record<string, unknown>> }>(res, "catalog");
    Object.assign(out, d.Products ?? {});
  }
  return out;
}

function toItem(productId: string, p: Record<string, unknown>): XcloudCatalogItem | null {
  const titleId = p["XCloudTitleId"];
  if (typeof titleId !== "string" || !titleId) return null;
  return {
    productId,
    titleId,
    title: String(p["ProductTitle"] ?? ""),
    publisher: String(p["PublisherName"] ?? ""),
    poster: img(p["Image_Poster"]),
    tile: img(p["Image_Tile"]),
    categories: (p["LocalizedCategories"] as string[] | undefined) ?? (p["Categories"] as string[] | undefined) ?? [],
  };
}

export async function cloudCatalog(market = DEFAULT_MARKET, language = DEFAULT_LANGUAGE): Promise<XcloudCatalogItem[]> {
  const res = await request(`https://catalog.gamepass.com/sigls/v2?id=${CLOUD_SIGL}&language=${language}&market=${market}`, { timeout: 20_000 });
  const list = await json<{ id?: string }[]>(res, "sigl");
  const ids = list.map((x) => x.id).filter((x): x is string => typeof x === "string");
  const prods = await products(ids, "RemoteLowJade0", market, language);
  return ids
    .map((id) => (prods[id] ? toItem(id, prods[id]!) : null))
    .filter((x): x is XcloudCatalogItem => !!x)
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
}

export async function productDetails(ids: string[], market = DEFAULT_MARKET, language = DEFAULT_LANGUAGE): Promise<XcloudProductDetail[]> {
  const prods = await products(ids, "RemoteHighSapphire0", market, language);
  return ids.flatMap((id) => {
    const p = prods[id];
    const base = p ? toItem(id, p) : null;
    if (!p || !base) return [];
    return [
      {
        ...base,
        description: String(p["ProductDescription"] ?? p["ProductDescriptionShort"] ?? ""),
        developer: String(p["DeveloperName"] ?? ""),
        hero: img(p["Image_Hero"]),
        titledHero: img(p["Image_TitledHero"]),
        screenshots: ((p["Screenshots"] as unknown[] | undefined) ?? []).map(img).filter((x): x is string => !!x).slice(0, 8),
        attributes: ((p["Attributes"] as { Name: string; LocalizedName: string }[] | undefined) ?? []).map((a) => ({ name: a.Name, label: a.LocalizedName })),
        rating: ((p["ContentRating"] as { LongName?: string } | undefined)?.LongName as string | undefined) ?? null,
      },
    ];
  });
}

/* ---------- What THIS account can stream (xCloud /v2/titles) ---------- */

export type CloudAccess = "account" | "subscription" | "unknown";

export interface AccountCatalogItem extends XcloudCatalogItem {
  /** "account": the signed-in account can stream it now; "subscription": listed in the cloud catalogue but not unlocked for this account. */
  access: CloudAccess;
}

export interface AccountCatalog {
  items: AccountCatalogItem[];
  /** Product ids Microsoft lists as this account's recent cloud games (newest first). */
  recent: string[];
  offering: "xgpuweb" | "xgpuwebf2p";
  /** False when Microsoft didn't say which titles are unlocked (then access is "unknown"). */
  entitlementKnown: boolean;
}

interface V2Title {
  titleId?: string;
  details?: { productId?: string; hasEntitlement?: boolean; name?: string };
}

export async function accountCatalog(baseUri: string, gsToken: string, offering: "xgpuweb" | "xgpuwebf2p", market = DEFAULT_MARKET, language = DEFAULT_LANGUAGE): Promise<AccountCatalog> {
  const [titles, mru, catalog] = await Promise.all([
    xcloudCall(baseUri, gsToken, { op: "titles" }),
    xcloudCall(baseUri, gsToken, { op: "mru" }).catch(() => ({ status: 0, body: null as Json })),
    cloudCatalog(market, language),
  ]);
  if (titles.status === 401 || titles.status === 403) throw new XboxError("Acesso ao Xbox Cloud Gaming expirou.", "auth", titles.status);
  if (titles.status >= 400) throw new XboxError(`titles: ${titles.status}`, "http", titles.status);
  const results = (((titles.body as { results?: V2Title[] } | null)?.results ?? []) as V2Title[]).filter((t) => t.details?.productId);
  const entitlementKnown = results.some((t) => typeof t.details?.hasEntitlement === "boolean");
  const unlocked = new Set(results.filter((t) => t.details?.hasEntitlement === true).map((t) => t.details!.productId!.toUpperCase()));
  const inCatalog = new Set(catalog.map((c) => c.productId));
  // Titles the account can stream that aren't in the public Game Pass list (e.g. free-to-play or owned games).
  const extraIds = [...unlocked].filter((id) => !inCatalog.has(id) && /^[A-Z0-9]{12}$/.test(id));
  const extraProducts = extraIds.length ? await products(extraIds, "RemoteLowJade0", market, language).catch(() => ({}) as Record<string, Record<string, unknown>>) : {};
  const extra = extraIds.map((id) => (extraProducts[id] ? toItem(id, extraProducts[id]!) : null)).filter((x): x is XcloudCatalogItem => !!x);
  const access = (id: string): CloudAccess => (!entitlementKnown ? "unknown" : unlocked.has(id) ? "account" : "subscription");
  const items: AccountCatalogItem[] = [...catalog, ...extra]
    .map((c) => ({ ...c, access: access(c.productId) }))
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  const recent = (((mru.body as { results?: V2Title[] } | null)?.results ?? []) as V2Title[])
    .map((t) => t.details?.productId?.toUpperCase())
    .filter((x): x is string => !!x && /^[A-Z0-9]{12}$/.test(x));
  return { items, recent, offering, entitlementKnown };
}

/* ---------- Achievements (Xbox Live, real account data) ---------- */

export interface XboxAchievementTitle {
  titleId: string;
  name: string;
  image: string | null;
  earned: number;
  total: number | null;
  gamerscore: number;
  maxGamerscore: number | null;
  progress: number | null;
  lastPlayed: string | null;
}

export interface XboxRecentAchievement {
  id: string;
  name: string;
  game: string;
  icon: string | null;
  gamerscore: number | null;
  unlockedAt: string | null;
}

export interface XboxAchievements {
  gamertag: string | null;
  avatar: string | null;
  gamerscore: number | null;
  unlockedTotal: number;
  titles: XboxAchievementTitle[];
  recent: XboxRecentAchievement[];
  /** Parts Microsoft didn't return (shown honestly as unavailable). */
  missing: ("profile" | "titles" | "recent")[];
}

async function xblGet<T>(url: string, auth: string, contract: string): Promise<T> {
  const res = await request(url, { headers: { Authorization: auth, "x-xbl-contract-version": contract, "Accept-Language": DEFAULT_LANGUAGE, Accept: "application/json" } });
  return json<T>(res, new URL(url).hostname);
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Gamerscore, per-game progress and recent unlocks for the signed-in account. Never invents values. */
export async function achievements(refreshToken: string): Promise<XboxAchievements> {
  const ms = await refreshMsToken(refreshToken);
  const user = await xboxUserToken(ms.access_token);
  const web = await xsts(user.Token, "http://xboxlive.com");
  const xui = web.DisplayClaims?.xui?.[0];
  if (!xui?.uhs || !xui.xid) throw new XboxError("O Xbox Live não informou o perfil desta conta.", "auth");
  const auth = `XBL3.0 x=${xui.uhs};${web.Token}`;
  const xuid = xui.xid;
  const missing: XboxAchievements["missing"] = [];

  const [profile, history, recent] = await Promise.all([
    xblGet<{ profileUsers?: { settings?: { id: string; value: string }[] }[] }>(
      `https://profile.xboxlive.com/users/xuid(${xuid})/profile/settings?settings=Gamerscore,Gamertag,GameDisplayPicRaw`,
      auth,
      "2",
    ).catch(() => null),
    xblGet<{ titles?: Record<string, unknown>[] }>(`https://titlehub.xboxlive.com/users/xuid(${xuid})/titles/titlehistory/decoration/achievement,image?maxItems=24`, auth, "2").catch(() => null),
    xblGet<{ achievements?: Record<string, unknown>[] }>(
      `https://achievements.xboxlive.com/users/xuid(${xuid})/achievements?unlockedOnly=true&orderBy=UnlockTime&maxItems=6`,
      auth,
      "4",
    ).catch(() => null),
  ]);

  const settings = new Map((profile?.profileUsers?.[0]?.settings ?? []).map((s) => [s.id, s.value]));
  if (!profile) missing.push("profile");
  const gs = Number(settings.get("Gamerscore"));

  const titles: XboxAchievementTitle[] = (history?.titles ?? [])
    .map((t) => {
      const a = (t["achievement"] ?? {}) as Record<string, unknown>;
      const earned = num(a["currentAchievements"]) ?? 0;
      return {
        titleId: String(t["titleId"] ?? ""),
        name: String(t["name"] ?? ""),
        image: typeof t["displayImage"] === "string" ? (t["displayImage"] as string) : null,
        earned,
        total: num(a["totalAchievements"]) || null,
        gamerscore: num(a["currentGamerscore"]) ?? 0,
        maxGamerscore: num(a["totalGamerscore"]) || null,
        progress: num(a["progressPercentage"]),
        lastPlayed: typeof (t["titleHistory"] as { lastTimePlayed?: string } | undefined)?.lastTimePlayed === "string" ? (t["titleHistory"] as { lastTimePlayed: string }).lastTimePlayed : null,
      };
    })
    .filter((t) => t.titleId && t.name && (t.earned > 0 || (t.total ?? 0) > 0));
  if (!history) missing.push("titles");

  const recentList: XboxRecentAchievement[] = (recent?.achievements ?? []).map((r) => {
    const reward = ((r["rewards"] as { type?: string; value?: string }[] | undefined) ?? []).find((x) => x.type === "Gamerscore");
    const icon = ((r["mediaAssets"] as { type?: string; url?: string }[] | undefined) ?? []).find((m) => m.type === "Icon")?.url ?? null;
    return {
      id: `${String(r["serviceConfigId"] ?? "")}-${String(r["id"] ?? "")}`,
      name: String(r["name"] ?? ""),
      game: String(((r["titleAssociations"] as { name?: string }[] | undefined) ?? [])[0]?.name ?? ""),
      icon,
      gamerscore: reward?.value ? Number(reward.value) : null,
      unlockedAt: String((r["progression"] as { timeUnlocked?: string } | undefined)?.timeUnlocked ?? "") || null,
    };
  }).filter((r) => r.name);
  if (!recent) missing.push("recent");

  return {
    gamertag: settings.get("Gamertag") ?? xui.gtg ?? null,
    avatar: settings.get("GameDisplayPicRaw") ?? null,
    gamerscore: Number.isFinite(gs) ? gs : null,
    unlockedTotal: titles.reduce((n, t) => n + t.earned, 0),
    titles,
    recent: recentList,
    missing,
  };
}
