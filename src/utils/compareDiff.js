/**
 * Compare table helpers. GET /products/compare returns rows aligned by the spec schema:
 *   {key, label, group, unit, values: (string|null)[], different: boolean}
 */

const norm = (v) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim().toLowerCase());

/**
 * Re-computes `different` from the values (the API flag is trusted only when present).
 * A row with an empty cell and a filled cell counts as different.
 * @param {Array<{values: Array<string|null>, different?: boolean}>} rows
 */
export function markDifferences(rows) {
  return rows.map((r) => {
    const set = new Set(r.values.map(norm));
    return { ...r, different: typeof r.different === 'boolean' ? r.different || set.size > 1 : set.size > 1 };
  });
}

/** @param {Array<{different: boolean}>} rows @param {boolean} onlyDifferent */
export function filterRows(rows, onlyDifferent) {
  return onlyDifferent ? rows.filter((r) => r.different) : rows;
}

/**
 * Groups rows by `group`, keeping first-seen order of groups and rows.
 * @template {{group?: string|null}} R
 * @param {R[]} rows
 * @returns {Array<{group: string, rows: R[]}>}
 */
export function groupRows(rows) {
  const order = [];
  const map = new Map();
  for (const r of rows) {
    const g = r.group || 'extra';
    if (!map.has(g)) {
      map.set(g, []);
      order.push(g);
    }
    map.get(g).push(r);
  }
  return order.map((group) => ({ group, rows: map.get(group) }));
}

/** Cheapest product index (ties: none highlighted). */
export function cheapestIndex(products) {
  const prices = products.map((p) => Number(p?.price_sdg) || 0);
  if (prices.length < 2) return -1;
  const min = Math.min(...prices);
  const at = prices.flatMap((p, i) => (p === min ? [i] : []));
  return at.length === 1 ? at[0] : -1;
}
