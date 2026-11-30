/**
 * Guest wishlist -> account merge. Runs once per sign-in: the server list is the base, guest items that
 * the server does not know yet are added (capped, so a huge guest list cannot cause a request storm).
 */

export const WISHLIST_MAX = 200;
export const MERGE_BATCH_MAX = 30;

/** @param {unknown} id */
const key = (id) => String(id);

/**
 * @param {Array<{id: number|string}>} serverItems
 * @param {Array<{id: number|string}>} guestItems
 * @returns {{merged: Array<{id: number|string}>, toAdd: Array<{id: number|string}>, skipped: number}}
 */
export function planWishlistMerge(serverItems, guestItems) {
  const have = new Set(serverItems.map((p) => key(p.id)));
  const toAddAll = [];
  for (const p of guestItems) {
    if (!p || p.id === undefined || p.id === null || have.has(key(p.id))) continue;
    have.add(key(p.id));
    toAddAll.push(p);
  }
  const room = Math.max(0, WISHLIST_MAX - serverItems.length);
  const toAdd = toAddAll.slice(0, Math.min(room, MERGE_BATCH_MAX));
  return { merged: [...toAdd, ...serverItems], toAdd, skipped: toAddAll.length - toAdd.length };
}
