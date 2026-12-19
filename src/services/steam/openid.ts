// Steam sign-in uses OpenID 2.0 (https://steamcommunity.com/dev). Pure helpers, safe on client and server.

export const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";
export const STEAM_RETURN_PATH = "/conectar/steam";
const IDENTIFIER_SELECT = "http://specs.openid.net/auth/2.0/identifier_select";
const CLAIMED_ID = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

export function buildSteamLoginUrl(origin: string): string {
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": `${origin}${STEAM_RETURN_PATH}`,
    "openid.realm": origin,
    "openid.identity": IDENTIFIER_SELECT,
    "openid.claimed_id": IDENTIFIER_SELECT,
  });
  return `${STEAM_OPENID_ENDPOINT}?${params.toString()}`;
}

/** SteamID64 from the claimed id Steam returns, or null when it is not a Steam identity. */
export function steamIdFromClaimedId(claimedId: string | undefined | null): string | null {
  if (!claimedId) return null;
  return CLAIMED_ID.exec(claimedId)?.[1] ?? null;
}

/** Keeps only the openid.* parameters of a callback URL query. */
export function pickOpenIdParams(search: string): Record<string, string> {
  const out: Record<string, string> = {};
  new URLSearchParams(search).forEach((value, key) => {
    if (key.startsWith("openid.")) out[key] = value;
  });
  return out;
}

export function isSteamId(value: string): boolean {
  return /^\d{17}$/.test(value);
}

/** Steam CDN art for any app id (portrait cover, wide hero, header). */
export function steamArt(appId: number) {
  const base = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}`;
  return {
    cover: `${base}/library_600x900_2x.jpg`,
    hero: `${base}/library_hero.jpg`,
    logo: `${base}/logo.png`,
    header: `${base}/header.jpg`,
  };
}

export function steamRunUrl(appId: number): string {
  return `steam://rungameid/${appId}`;
}
