// Search/filter over the real Xbox Cloud Gaming list (pure — tested in cloud-search.test.ts).
import type { AccountCatalogItem } from "@/services/xbox/xbox-api";

export type CloudScope = "account" | "all";

export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[™®©:’'.,!-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** "account" keeps only games this account can stream; "all" is the whole cloud catalogue. */
export function filterCloudGames(items: readonly AccountCatalogItem[], opts: { query: string; scope: CloudScope }): AccountCatalogItem[] {
  const q = normalize(opts.query);
  const words = q ? q.split(" ") : [];
  const scoped = opts.scope === "account" ? items.filter((g) => g.access === "account") : items;
  if (!words.length) return [...scoped];
  const hits = scoped.filter((g) => {
    const hay = normalize(`${g.title} ${g.publisher}`);
    return words.every((w) => hay.includes(w));
  });
  // Titles starting with the query first, then alphabetical.
  return hits.sort((a, b) => Number(normalize(b.title).startsWith(q)) - Number(normalize(a.title).startsWith(q)) || a.title.localeCompare(b.title, "pt-BR"));
}

/** One tile per game: Series X|S and Xbox One editions are separate products with the same title. */
export function dedupeByTitle<T extends { title: string; access: AccountCatalogItem["access"] }>(items: readonly T[]): T[] {
  const best = new Map<string, T>();
  for (const g of items) {
    const key = normalize(g.title);
    const prev = best.get(key);
    if (!prev || (prev.access !== "account" && g.access === "account")) best.set(key, g);
  }
  return items.filter((g) => best.get(normalize(g.title)) === g);
}
