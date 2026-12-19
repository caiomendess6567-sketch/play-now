// Rules for local multiplayer indicators. Pure — tested in local-multiplayer.test.ts.
import { LOCAL_MULTIPLAYER, STEAM_LOCAL_CATEGORIES, type LocalMultiplayerGame, type LocalService } from "@/data/local-multiplayer";

/** Play Now supports two local controllers in the same session, so at most two icons are drawn. */
export const MAX_CONTROLLER_ICONS = 2;

export function findLocalGameBySteamId(appId: number): LocalMultiplayerGame | undefined {
  return LOCAL_MULTIPLAYER.find((g) => g.steamAppId === appId);
}

export function findLocalGameByXcloudProduct(productId: string): LocalMultiplayerGame | undefined {
  return LOCAL_MULTIPLAYER.find((g) => g.xcloudProductIds?.includes(productId));
}

/**
 * Controllers Play Now should register for an xCloud session: 2 only when local co-op is confirmed
 * for that product on Xbox Cloud Gaming AND two controllers are actually connected.
 */
export function xcloudSessionPlayers(productId: string, connectedPads: number): 1 | 2 {
  const confirmed = confirmedLocalPlayers(findLocalGameByXcloudProduct(productId), "xbox-cloud");
  return confirmed >= 2 && connectedPads >= 2 ? 2 : 1;
}

/** xCloud product ids worth checking against the live catalogue. */
export const XCLOUD_COOP_PRODUCT_IDS: string[] = LOCAL_MULTIPLAYER.flatMap((g) =>
  g.support.some((s) => s.service === "xbox-cloud") ? (g.xcloudProductIds ?? []) : [],
);

export function hasSteamLocalCategory(categoryIds: readonly number[] | null | undefined): boolean {
  return !!categoryIds && categoryIds.some((c) => (STEAM_LOCAL_CATEGORIES as readonly number[]).includes(c));
}

/**
 * Local players confirmed for a game on a service. Returns 1 (single controller) unless the
 * service is explicitly supported — and, for Steam, the live store check did not contradict it.
 * `steamCategories` undefined = live check not loaded yet (keeps the curated confirmation).
 */
export function confirmedLocalPlayers(
  game: LocalMultiplayerGame | undefined,
  service: LocalService,
  steamCategories?: readonly number[] | null,
): number {
  if (!game || game.notSupported?.includes(service)) return 1;
  const support = game.support.find((s) => s.service === service);
  if (!support) return 1;
  if (service === "steam" && steamCategories !== undefined && !hasSteamLocalCategory(steamCategories)) return 1;
  return Math.max(1, support.maxPlayers);
}

export function controllerIcons(players: number): { icons: number; extra: number } {
  const icons = Math.min(Math.max(players, 1), MAX_CONTROLLER_ICONS);
  return { icons, extra: Math.max(0, players - MAX_CONTROLLER_ICONS) };
}

/** Games that fit a given number of players on any service ("Modo sofá"). */
export function gamesForPlayers(games: LocalMultiplayerGame[], players: number): LocalMultiplayerGame[] {
  if (players < 2) return games;
  return games.filter((g) => g.support.some((s) => s.maxPlayers >= players));
}

export const LOCAL_SERVICE_LABELS: Record<LocalService, string> = {
  steam: "Steam",
  "xbox-cloud": "Xbox Cloud Gaming",
};
export type { LocalService };
