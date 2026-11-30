import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * @template T
 * @typedef {object} CursorPage
 * @property {T[]} items
 * @property {string|null} nextCursor
 * @property {boolean} hasMore
 * @property {number|null} [total]
 */

/**
 * Cursor pagination with an explicit "load more" (no scroll-triggered fetching).
 * - the first page loads whenever `resetKey` changes (filters, search, sort), the previous request is aborted;
 * - loadMore() is ignored while a request is running, so a double tap cannot fetch the same page twice;
 * - a failed page keeps the items already shown (loadMoreError) and can be retried;
 * - items are de-duplicated by `id`.
 *
 * @template T
 * @param {(cursor: string|null, signal: AbortSignal) => Promise<CursorPage<T>>} fetchPage
 * @param {string} resetKey
 * @param {{initial?: CursorPage<T>|null}} [options] `initial` seeds the first page (server rendering, tests): no request for it
 */
export function useCursorList(fetchPage, resetKey, { initial = null } = {}) {
  const [state, setState] = useState({
    items: initial ? dedupe(initial.items) : [], total: initial?.total ?? null,
    nextCursor: initial?.nextCursor ?? null, hasMore: Boolean(initial?.hasMore && initial?.nextCursor),
    loading: !initial, loadingMore: false, error: null, loadMoreError: null,
  });
  const seededRef = useRef(Boolean(initial));
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const controllerRef = useRef(null);
  const busyRef = useRef(false);
  const cursorRef = useRef(initial?.nextCursor ?? null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (seededRef.current) {
      seededRef.current = false; // the seeded first page stands for the first key
      controllerRef.current = new AbortController();
      return () => controllerRef.current?.abort();
    }
    const controller = new AbortController();
    controllerRef.current?.abort();
    controllerRef.current = controller;
    busyRef.current = true;
    cursorRef.current = null;
    setState((s) => ({ ...s, items: [], loading: true, loadingMore: false, error: null, loadMoreError: null, hasMore: false, nextCursor: null }));
    fetchRef.current(null, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        cursorRef.current = page.nextCursor;
        setState((s) => ({
          ...s, items: dedupe(page.items), total: page.total ?? null,
          nextCursor: page.nextCursor, hasMore: Boolean(page.hasMore && page.nextCursor), loading: false,
        }));
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setState((s) => ({ ...s, loading: false, error: err }));
      })
      .finally(() => {
        if (!controller.signal.aborted) busyRef.current = false;
      });
    return () => controller.abort();
  }, [resetKey, attempt]);

  const loadMore = useCallback(() => {
    if (busyRef.current || !cursorRef.current) return;
    const controller = controllerRef.current;
    if (!controller || controller.signal.aborted) return;
    busyRef.current = true;
    const cursor = cursorRef.current;
    setState((s) => ({ ...s, loadingMore: true, loadMoreError: null }));
    fetchRef.current(cursor, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        cursorRef.current = page.nextCursor;
        setState((s) => ({
          ...s, items: dedupe([...s.items, ...page.items]), total: page.total ?? s.total,
          nextCursor: page.nextCursor, hasMore: Boolean(page.hasMore && page.nextCursor), loadingMore: false,
        }));
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setState((s) => ({ ...s, loadingMore: false, loadMoreError: err }));
      })
      .finally(() => {
        if (!controller.signal.aborted) busyRef.current = false;
      });
  }, []);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, loadMore, retry };
}

/** @template {{id?: unknown}} T @param {T[]} list @returns {T[]} */
export function dedupe(list) {
  const seen = new Set();
  const out = [];
  for (const it of list) {
    const id = it?.id;
    if (id !== undefined && id !== null) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(it);
  }
  return out;
}
