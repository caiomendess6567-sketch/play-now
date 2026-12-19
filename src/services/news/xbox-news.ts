// "Novidades" (Para você): real, official Xbox content only — no fictional news, prices or dates.
// Sources (public, no account needed):
//  - Xbox Wire em Português RSS (news.xbox.com/pt-br/feed) — official announcements.
//  - Xbox Store deals channel (emerald.xboxservices.com, same API as xbox.com/pt-BR/games/browse) —
//    real prices, discount and offer end date in BRL.
//  - Game Pass lists (catalog.gamepass.com sigls) — "Chegando ao Game Pass", "Adicionados
//    recentemente" and "Saindo de cena em breve", with official art.
// Each section is fetched on its own so one unavailable source never hides the others.
// Pure fetch + parse: runs inside a server function and in tests.

export type Section<T> = { ok: true; items: T[] } | { ok: false; message: string };

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  image: string | null;
  /** ISO date of publication. */
  date: string | null;
  categories: string[];
  author: string | null;
}

export interface StoreDeal {
  productId: string;
  title: string;
  image: string | null;
  /** Current price (BRL) as published by the Xbox Store. */
  price: number;
  /** Previous price (MSRP) as published by the Xbox Store. */
  previousPrice: number;
  /** Discount percentage published by the store, rounded. */
  discount: number;
  currency: string;
  /** ISO end date of the offer, when the store publishes one. */
  endsAt: string | null;
  url: string;
}

export interface PassGame {
  productId: string;
  title: string;
  image: string | null;
  publisher: string;
  /** Streams on Xbox Cloud Gaming (official catalogue flag). */
  cloud: boolean;
  url: string;
}

export interface XboxNews {
  fetchedAt: string;
  articles: Section<NewsArticle>;
  deals: Section<StoreDeal>;
  comingToPass: Section<PassGame>;
  recentlyAdded: Section<PassGame>;
  leavingSoon: Section<PassGame>;
}

const MARKET = "BR";
const LANGUAGE = "pt-BR";
const WIRE_FEED = "https://news.xbox.com/pt-br/feed/";
const SIGL = {
  recentlyAdded: "f13cf6b4-57e6-4459-89df-6aec18cf0538",
  comingToPass: "095bda36-f5cd-43f2-9ee1-0a72f371fb96",
  leavingSoon: "393f05bf-e596-4ef6-9487-6d4fa0eab987",
} as const;

async function get(url: string, init: RequestInit = {}, timeout = 15_000): Promise<Response> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

/* ---------- Xbox Wire RSS ---------- */

const decodeEntities = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

const cdata = (s: string) => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").trim();

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? cdata(m[1]!) : null;
}

/** Parses the Xbox Wire RSS feed. Pure (tested). */
export function parseWireFeed(xml: string, limit = 12): NewsArticle[] {
  const items = xml.split(/<item>/).slice(1);
  return items.slice(0, limit).flatMap((raw) => {
    const item = raw.split("</item>")[0] ?? "";
    const title = tag(item, "title");
    const url = tag(item, "link");
    if (!title || !url || !/^https:\/\/news\.xbox\.com\//.test(url)) return [];
    const pub = tag(item, "pubDate");
    const date = pub && !Number.isNaN(Date.parse(pub)) ? new Date(pub).toISOString() : null;
    const categories = Array.from(item.matchAll(/<category>([\s\S]*?)<\/category>/g)).map((m) => decodeEntities(cdata(m[1]!)));
    const content = tag(item, "content:encoded") ?? "";
    const img = content.match(/<img[^>]+src="(https:\/\/[^"]+)"/);
    return [
      {
        id: tag(item, "guid") ?? url,
        title: decodeEntities(title),
        url,
        image: img ? decodeEntities(img[1]!) : null,
        date,
        categories,
        author: tag(item, "dc:creator"),
      },
    ];
  });
}

export async function fetchWire(): Promise<NewsArticle[]> {
  const res = await get(WIRE_FEED, { headers: { Accept: "application/rss+xml, application/xml" } });
  const items = parseWireFeed(await res.text());
  if (!items.length) throw new Error("feed vazio");
  return items;
}

/* ---------- Xbox Store deals ---------- */

interface EmeraldPrice {
  discountPercentage?: number;
  listPrice?: number;
  msrp?: number;
  currency?: string;
  endDateUtc?: string;
}
interface EmeraldProduct {
  productId?: string;
  title?: string;
  images?: Record<string, { url?: string } | undefined>;
  specificPrices?: { purchaseable?: EmeraldPrice[] };
}

export const slug = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "jogo";

export const storeUrl = (productId: string, title: string) => `https://www.xbox.com/pt-BR/games/store/${slug(title)}/${productId}`;

/** "11/20/2026 09:59:59" (UTC, US format) → ISO; far-future placeholders mean "no end date". */
export function parseStoreDate(s: string | undefined): string | null {
  const m = s?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const year = Number(m[3]);
  if (year >= 9000) return null;
  return new Date(Date.UTC(year, Number(m[1]) - 1, Number(m[2]), Number(m[4]), Number(m[5]), Number(m[6]))).toISOString();
}

/** Keeps only products the store itself marks as discounted. Pure (tested). */
export function parseDeals(products: EmeraldProduct[], limit = 16): StoreDeal[] {
  const out: StoreDeal[] = [];
  for (const p of products) {
    if (!p.productId || !p.title) continue;
    const offer = (p.specificPrices?.purchaseable ?? []).find((o) => (o.discountPercentage ?? 0) > 0 && (o.msrp ?? 0) > (o.listPrice ?? 0));
    if (!offer) continue;
    const image = p.images?.["boxArt"]?.url ?? p.images?.["poster"]?.url ?? null;
    out.push({
      productId: p.productId,
      title: p.title,
      image,
      price: offer.listPrice ?? 0,
      previousPrice: offer.msrp ?? 0,
      discount: Math.round(offer.discountPercentage ?? 0),
      currency: offer.currency ?? "BRL",
      endsAt: parseStoreDate(offer.endDateUtc),
      url: storeUrl(p.productId, p.title),
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchDeals(): Promise<StoreDeal[]> {
  const res = await get(`https://emerald.xboxservices.com/xboxcomfd/browse?locale=${LANGUAGE}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "x-ms-api-version": "1.1", "MS-CV": "playnow.1" },
    body: JSON.stringify({ Filters: "", ReturnFilters: false, ChannelKeyToBeUsedInResponse: "DEALS", ChannelId: "DynamicChannel.GameDeals" }),
  });
  const data = (await res.json()) as { productSummaries?: EmeraldProduct[] };
  return parseDeals(data.productSummaries ?? []);
}

/* ---------- Game Pass lists ---------- */

const img = (o: unknown): string | null => {
  const url = (o as { URL?: string } | undefined)?.URL;
  return url ? (url.startsWith("//") ? `https:${url}` : url) : null;
};

async function siglIds(id: string): Promise<string[]> {
  const res = await get(`https://catalog.gamepass.com/sigls/v2?id=${id}&language=${LANGUAGE}&market=${MARKET}`);
  const list = (await res.json()) as { id?: string }[];
  return list.map((x) => x.id).filter((x): x is string => typeof x === "string" && /^[A-Z0-9]{12}$/.test(x));
}

async function passProducts(ids: string[]): Promise<PassGame[]> {
  if (!ids.length) return [];
  const res = await get(`https://catalog.gamepass.com/v3/products?market=${MARKET}&language=${LANGUAGE}&hydration=RemoteLowJade0`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "ms-cv": "0", "calling-app-name": "Xbox Cloud Gaming Web", "calling-app-version": "24.17.63" },
    body: JSON.stringify({ Products: ids }),
  });
  const data = (await res.json()) as { Products?: Record<string, Record<string, unknown>> };
  const prods = data.Products ?? {};
  return ids.flatMap((id) => {
    const p = prods[id];
    if (!p) return [];
    const title = String(p["ProductTitle"] ?? "").trim();
    if (!title) return [];
    return [
      {
        productId: id,
        title,
        image: img(p["Image_Poster"]) ?? img(p["Image_Tile"]),
        publisher: String(p["PublisherName"] ?? ""),
        cloud: typeof p["XCloudTitleId"] === "string" && !!p["XCloudTitleId"],
        url: storeUrl(id, title),
      },
    ];
  });
}

export async function fetchPassList(which: keyof typeof SIGL, limit = 14): Promise<PassGame[]> {
  const ids = (await siglIds(SIGL[which])).slice(0, limit);
  return passProducts(ids);
}

/* ---------- All sections ---------- */

async function section<T>(load: () => Promise<T[]>, what: string): Promise<Section<T>> {
  try {
    return { ok: true, items: await load() };
  } catch (e) {
    console.error(`[novidades] ${what}:`, e);
    return { ok: false, message: `Não foi possível atualizar ${what} agora.` };
  }
}

export async function loadXboxNews(): Promise<XboxNews> {
  const [articles, deals, comingToPass, recentlyAdded, leavingSoon] = await Promise.all([
    section(fetchWire, "as notícias do Xbox Wire"),
    section(fetchDeals, "as promoções da Xbox Store"),
    section(() => fetchPassList("comingToPass"), "os jogos que estão chegando ao Game Pass"),
    section(() => fetchPassList("recentlyAdded"), "os jogos adicionados ao Game Pass"),
    section(() => fetchPassList("leavingSoon"), "os jogos que estão saindo do Game Pass"),
  ]);
  return { fetchedAt: new Date().toISOString(), articles, deals, comingToPass, recentlyAdded, leavingSoon };
}
