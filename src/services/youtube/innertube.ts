// YouTube catalogue data for the in-app YouTube screen. Uses the same public JSON endpoints the
// youtube.com web player uses (no key, no login). Playback always goes through YouTube's official
// embedded player — this module only reads titles, thumbnails, channels and related videos.
// Pure fetch + parse: runs on the server (createServerFn) and in tests.

const ENDPOINT = "https://www.youtube.com/youtubei/v1";
const CLIENT = { clientName: "WEB", clientVersion: "2.20251110.01.00", hl: "pt", gl: "BR" } as const;

export interface YtVideo {
  kind: "video";
  id: string;
  title: string;
  thumbnail: string;
  duration: string | null;
  live: boolean;
  channel: string | null;
  channelId: string | null;
  channelAvatar: string | null;
  meta: string[];
}

export interface YtChannel {
  kind: "channel";
  id: string;
  title: string;
  avatar: string | null;
  subtitle: string | null;
}

export type YtItem = YtVideo | YtChannel;

export interface YtPage {
  items: YtItem[];
  continuation: string | null;
}

export interface YtChannelPage extends YtPage {
  channel: { id: string; title: string; avatar: string | null; banner: string | null; meta: string[] };
}

export interface YtWatch {
  id: string;
  title: string;
  channel: string | null;
  channelId: string | null;
  channelAvatar: string | null;
  meta: string[];
  description: string;
  related: YtVideo[];
}

type Json = Record<string, unknown>;

function obj(v: unknown): Json | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null;
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function at(v: unknown, ...path: (string | number)[]): unknown {
  let cur: unknown = v;
  for (const key of path) {
    if (typeof key === "number") cur = arr(cur)[key];
    else cur = obj(cur)?.[key];
    if (cur === undefined || cur === null) return undefined;
  }
  return cur;
}

/** Text from {simpleText} | {runs:[{text}]} | {content}. */
export function ytText(v: unknown): string {
  const o = obj(v);
  if (!o) return typeof v === "string" ? v : "";
  if (typeof o["simpleText"] === "string") return o["simpleText"];
  if (typeof o["content"] === "string") return o["content"];
  if (typeof o["text"] === "string") return o["text"];
  const runs = arr(o["runs"]);
  if (runs.length) return runs.map((r) => String(obj(r)?.["text"] ?? "")).join("");
  return "";
}

function bestThumb(sources: unknown): string {
  const list = arr(sources)
    .map((s) => obj(s))
    .filter((s): s is Json => !!s && typeof s["url"] === "string");
  const best = list.sort((a, b) => Number(b["width"] ?? 0) - Number(a["width"] ?? 0))[0];
  const url = String(best?.["url"] ?? "");
  return url.startsWith("//") ? `https:${url}` : url;
}

function collect(node: unknown, keys: Set<string>, out: { key: string; value: Json }[], depth = 0): void {
  if (depth > 40) return;
  if (Array.isArray(node)) {
    for (const n of node) collect(n, keys, out, depth + 1);
    return;
  }
  const o = obj(node);
  if (!o) return;
  for (const [k, v] of Object.entries(o)) {
    const vo = obj(v);
    if (keys.has(k) && vo) {
      out.push({ key: k, value: vo });
      continue; // don't descend into an item we already parsed
    }
    collect(v, keys, out, depth + 1);
  }
}

function parseVideoRenderer(r: Json): YtVideo | null {
  const id = r["videoId"];
  if (typeof id !== "string") return null;
  const owner = at(r, "ownerText", "runs", 0) ?? at(r, "longBylineText", "runs", 0) ?? at(r, "shortBylineText", "runs", 0);
  const badges = arr(r["badges"]).map((b) => String(at(b, "metadataBadgeRenderer", "style") ?? ""));
  const overlayLive = arr(r["thumbnailOverlays"]).some((o) => at(o, "thumbnailOverlayTimeStatusRenderer", "style") === "LIVE");
  const duration = ytText(r["lengthText"]) || null;
  return {
    kind: "video",
    id,
    title: ytText(r["title"]),
    thumbnail: bestThumb(at(r, "thumbnail", "thumbnails")) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    duration,
    live: !duration && (overlayLive || badges.includes("BADGE_STYLE_TYPE_LIVE_NOW")),
    channel: owner ? ytText(owner) || null : null,
    channelId: (at(owner, "navigationEndpoint", "browseEndpoint", "browseId") as string | undefined) ?? null,
    channelAvatar:
      bestThumb(at(r, "channelThumbnailSupportedRenderers", "channelThumbnailWithLinkRenderer", "thumbnail", "thumbnails")) ||
      bestThumb(at(r, "channelThumbnail", "thumbnails")) ||
      null,
    meta: [ytText(r["viewCountText"]) || ytText(r["shortViewCountText"]), ytText(r["publishedTimeText"])].filter(Boolean),
  };
}

function parseLockup(r: Json): YtVideo | null {
  const id = r["contentId"];
  const type = r["contentType"];
  if (typeof id !== "string" || (type && type !== "LOCKUP_CONTENT_TYPE_VIDEO")) return null;
  const thumbVm = obj(at(r, "contentImage", "thumbnailViewModel"));
  const badges: string[] = [];
  for (const ov of arr(thumbVm?.["overlays"])) {
    for (const b of arr(at(ov, "thumbnailBottomOverlayViewModel", "badges"))) {
      const t = at(b, "thumbnailBadgeViewModel", "text");
      if (typeof t === "string") badges.push(t);
    }
  }
  const md = obj(at(r, "metadata", "lockupMetadataViewModel"));
  const rows = arr(at(md, "metadata", "contentMetadataViewModel", "metadataRows"));
  const parts = rows.map((row) => arr(obj(row)?.["metadataParts"]).map((p) => ytText(obj(p)?.["text"])).filter(Boolean));
  const avatar = obj(at(md, "image", "decoratedAvatarViewModel"));
  const channelId = at(avatar, "rendererContext", "commandContext", "onTap", "innertubeCommand", "browseEndpoint", "browseId");
  const duration = badges.find((b) => /\d:\d/.test(b)) ?? null;
  const live = badges.some((b) => /ao vivo|live/i.test(b));
  return {
    kind: "video",
    id,
    title: ytText(md?.["title"]),
    thumbnail: bestThumb(at(thumbVm, "image", "sources")) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    duration,
    live: !duration && live,
    channel: avatar ? (parts[0]?.[0] ?? null) : null,
    channelId: typeof channelId === "string" ? channelId : null,
    channelAvatar: bestThumb(at(avatar, "avatar", "avatarViewModel", "image", "sources")) || null,
    meta: (avatar ? parts.slice(1) : parts).flat(),
  };
}

function parseChannelRenderer(r: Json): YtChannel | null {
  const id = r["channelId"];
  if (typeof id !== "string") return null;
  return {
    kind: "channel",
    id,
    title: ytText(r["title"]),
    avatar: bestThumb(at(r, "thumbnail", "thumbnails")) || null,
    subtitle: [ytText(r["subscriberCountText"]), ytText(r["videoCountText"])].filter(Boolean).join(" · ") || null,
  };
}

const ITEM_KEYS = new Set(["videoRenderer", "compactVideoRenderer", "gridVideoRenderer", "lockupViewModel", "channelRenderer"]);

/** Every video / channel in an InnerTube response, de-duplicated, in page order. */
export function parseItems(json: unknown): YtItem[] {
  const found: { key: string; value: Json }[] = [];
  collect(json, ITEM_KEYS, found);
  const seen = new Set<string>();
  const items: YtItem[] = [];
  for (const { key, value } of found) {
    const item =
      key === "channelRenderer" ? parseChannelRenderer(value) : key === "lockupViewModel" ? parseLockup(value) : parseVideoRenderer(value);
    if (!item || !item.title) continue;
    const k = `${item.kind}:${item.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    items.push(item);
  }
  return items;
}

export function parseContinuation(json: unknown): string | null {
  const found: { key: string; value: Json }[] = [];
  collect(json, new Set(["continuationCommand"]), found);
  const token = found.map((f) => f.value["token"]).find((t): t is string => typeof t === "string");
  return token ?? null;
}

async function call(path: "search" | "browse" | "next", body: Json): Promise<unknown> {
  const res = await fetch(`${ENDPOINT}/${path}?prettyPrint=false`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept-Language": "pt-BR,pt;q=0.9" },
    body: JSON.stringify({ context: { client: CLIENT }, ...body }),
  });
  if (!res.ok) throw new Error(`YouTube respondeu ${res.status}`);
  return res.json();
}

export async function ytSearch(query: string, continuation?: string | null): Promise<YtPage> {
  const json = await call("search", continuation ? { continuation } : { query });
  return { items: parseItems(json), continuation: parseContinuation(json) };
}

/** Channel "Vídeos" tab. */
export async function ytChannel(channelId: string, continuation?: string | null): Promise<YtChannelPage> {
  const json = await call("browse", continuation ? { continuation } : { browseId: channelId, params: "EgZ2aWRlb3PyBgQKAjoA" });
  const header = obj(at(json, "header", "pageHeaderRenderer", "content", "pageHeaderViewModel"));
  const c4 = obj(at(json, "header", "c4TabbedHeaderRenderer"));
  const metaRows = arr(at(header, "metadata", "contentMetadataViewModel", "metadataRows"));
  const meta = metaRows.flatMap((row) => arr(obj(row)?.["metadataParts"]).map((p) => ytText(obj(p)?.["text"]))).filter(Boolean);
  const title =
    ytText(at(header, "title", "dynamicTextViewModel", "text")) ||
    ytText(c4?.["title"]) ||
    String(at(json, "metadata", "channelMetadataRenderer", "title") ?? "");
  return {
    channel: {
      id: channelId,
      title,
      avatar:
        bestThumb(at(header, "image", "decoratedAvatarViewModel", "avatar", "avatarViewModel", "image", "sources")) ||
        bestThumb(at(c4, "avatar", "thumbnails")) ||
        null,
      banner: bestThumb(at(header, "banner", "imageBannerViewModel", "image", "sources")) || bestThumb(at(c4, "banner", "thumbnails")) || null,
      meta,
    },
    items: parseItems(at(json, "contents") ?? at(json, "onResponseReceivedActions") ?? json).filter((i): i is YtVideo => i.kind === "video"),
    continuation: parseContinuation(json),
  };
}

export async function ytWatch(videoId: string): Promise<YtWatch> {
  const json = await call("next", { videoId });
  const primary = obj(at(json, "contents", "twoColumnWatchNextResults", "results", "results"));
  const found: { key: string; value: Json }[] = [];
  collect(primary, new Set(["videoPrimaryInfoRenderer", "videoSecondaryInfoRenderer"]), found);
  const p = found.find((f) => f.key === "videoPrimaryInfoRenderer")?.value;
  const s = found.find((f) => f.key === "videoSecondaryInfoRenderer")?.value;
  const owner = obj(at(s, "owner", "videoOwnerRenderer"));
  const related = parseItems(at(json, "contents", "twoColumnWatchNextResults", "secondaryResults")).filter(
    (i): i is YtVideo => i.kind === "video" && i.id !== videoId,
  );
  return {
    id: videoId,
    title: ytText(p?.["title"]),
    channel: ytText(owner?.["title"]) || null,
    channelId: (at(owner, "navigationEndpoint", "browseEndpoint", "browseId") as string | undefined) ?? null,
    channelAvatar: bestThumb(at(owner, "thumbnail", "thumbnails")) || null,
    meta: [ytText(at(p, "viewCount", "videoViewCountRenderer", "viewCount")), ytText(p?.["dateText"]), ytText(owner?.["subscriberCountText"])].filter(Boolean),
    description: ytText(at(s, "attributedDescription")) || ytText(at(s, "description")),
    related: related.slice(0, 20),
  };
}
