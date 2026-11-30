import { EXPORT_ROW_LIMIT } from '../../utils/csv';

/**
 * Loads further pages (sequentially, one request at a time) until the row limit, the last page or
 * an abort. Each request is a normal list call, so the hosting cost is (rows / page size) requests:
 * the UI states this before starting. `fetchPage(page)` resolves { rows, hasMore }.
 */
export async function collectPages({ fetchPage, startPage, initialRows = [], limit = EXPORT_ROW_LIMIT, signal, onProgress, keyOf = null }) {
  const seen = new Set();
  const fresh = (list) => (keyOf ? list.filter((r) => { const k = keyOf(r); if (seen.has(k)) return false; seen.add(k); return true; }) : list);
  let rows = fresh(initialRows).slice(0, limit);
  let page = startPage;
  let hasMore = true;
  while (hasMore && rows.length < limit) {
    if (signal?.aborted) return { rows, aborted: true, truncated: false };
    const res = await fetchPage(page);
    rows = rows.concat(fresh(res.rows || []));
    hasMore = Boolean(res.hasMore) && (res.rows || []).length > 0;
    page += 1;
    onProgress?.(Math.min(rows.length, limit));
  }
  const truncated = rows.length > limit || (hasMore && rows.length >= limit);
  return { rows: rows.slice(0, limit), aborted: false, truncated };
}

/** Number of list requests needed to reach `target` rows from `loaded`. */
export function requestsNeeded(loaded, target, pageSize) {
  if (target <= loaded) return 0;
  return Math.ceil((target - loaded) / Math.max(1, pageSize));
}
