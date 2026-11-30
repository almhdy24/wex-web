import { EXPORT_ROW_LIMIT } from '../../utils/csv';

/**
 * Loads further pages (sequentially, one request at a time) until the row limit, the last page or
 * an abort. `fetchPage(page, cursor)` resolves { rows, hasMore, nextCursor }; cursor-paged lists use the
 * returned nextCursor (page is then only a counter). Each request is a normal list call, so the hosting cost is (rows / page size) requests:
 * the UI states this before starting. `fetchPage(page)` resolves { rows, hasMore }.
 */
export async function collectPages({ fetchPage, startPage, initialRows = [], limit = EXPORT_ROW_LIMIT, signal, onProgress, keyOf = null }) {
  const seen = new Set();
  const fresh = (list) => (keyOf ? list.filter((r) => { const k = keyOf(r); if (seen.has(k)) return false; seen.add(k); return true; }) : list);
  let rows = fresh(initialRows).slice(0, limit);
  let page = startPage;
  let hasMore = true;
  let cursor = null;
  while (hasMore && rows.length < limit) {
    if (signal?.aborted) return { rows, aborted: true, truncated: false };
    const res = await fetchPage(page, cursor);
    cursor = res.nextCursor ?? null;
    rows = rows.concat(fresh(res.rows || []));
    hasMore = Boolean(res.hasMore) && (res.rows || []).length > 0 && (res.nextCursor === undefined || Boolean(res.nextCursor));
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

/**
 * Fire-and-forget audit of a finished export (POST /admin/exports/log). Never throws and never blocks
 * the download; `onFail(error)` is called only when the audit call failed (the page shows a toast).
 * Returns the promise so tests can await it.
 */
export function reportExport(logFn, entity, rowCount, filters, onFail) {
  try {
    return Promise.resolve(logFn(entity, Math.max(0, Math.min(100000, Math.floor(Number(rowCount) || 0))), filters || {})).catch((e) => {
      try { onFail?.(e); } catch { /* ignore */ }
    });
  } catch (e) {
    try { onFail?.(e); } catch { /* ignore */ }
    return Promise.resolve();
  }
}
