// Real play history: an entry is written only when a cloud game actually shows video in Play Now.
// Stored in profile.recent as "xbox:<productId>" (pure helpers, tested).

const PREFIX = "xbox:";
const PRODUCT = /^[A-Z0-9]{12}$/;

export const xboxHistoryId = (productId: string) => `${PREFIX}${productId}`;

/** Product ids launched in Play Now, newest first (non-Xbox and malformed entries are skipped). */
export function xboxHistory(recent: readonly string[]): string[] {
  return recent.filter((id) => id.startsWith(PREFIX)).map((id) => id.slice(PREFIX.length)).filter((id) => PRODUCT.test(id));
}

/** Play Now launches first, then Microsoft's own recent cloud titles, without duplicates. */
export function mergeRecent(local: readonly string[], microsoft: readonly string[], max = 10): string[] {
  return Array.from(new Set([...local, ...microsoft])).slice(0, max);
}
