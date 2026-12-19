// GeForce NOW compatibility from the public supported-games list NVIDIA publishes for its games page.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const LIST_URL = "https://static.nvidiagrid.net/supported-public-game-list/locales/gfnpc-pt-BR.json";
const FALLBACK_URL = "https://static.nvidiagrid.net/supported-public-game-list/locales/gfnpc-en-US.json";
const TTL = 6 * 60 * 60 * 1000;
let cache: { at: number; steam: Map<number, { title: string; optimized: boolean }>; total: number } | null = null;

async function loadList() {
  if (cache && Date.now() - cache.at < TTL) return cache;
  let res = await fetch(LIST_URL);
  if (!res.ok) res = await fetch(FALLBACK_URL);
  if (!res.ok) throw new Error(`Lista do GeForce NOW indisponível (${res.status})`);
  const list = (await res.json()) as { title: string; steamUrl?: string; status?: string; isFullyOptimized?: boolean }[];
  const steam = new Map<number, { title: string; optimized: boolean }>();
  for (const g of list) {
    const id = /\/app\/(\d+)/.exec(g.steamUrl ?? "")?.[1];
    if (id && g.status === "AVAILABLE") steam.set(Number(id), { title: g.title, optimized: !!g.isFullyOptimized });
  }
  cache = { at: Date.now(), steam, total: list.length };
  return cache;
}

export const getGeForceNowCompatibility = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ steamAppIds: z.array(z.number().int().positive()).max(500) }).parse(input))
  .handler(async ({ data }) => {
    const list = await loadList();
    const result: Record<number, boolean> = {};
    for (const id of data.steamAppIds) result[id] = list.steam.has(id);
    return { totalGames: list.total, steamApps: result, checkedAt: list.at };
  });
