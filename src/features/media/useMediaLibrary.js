import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../../api/admin';
import { describeApiError } from '../../api/errorMapper';
import { PAGE_SIZE, mergePage, prependUnique } from './mediaLogic';

/**
 * Library list state: search (debounced), unused filter, sort, cursor paging. Stale responses are dropped.
 * The API sorts newest|oldest|largest only; there is no "recently used" order, so newest is the default.
 */
export default function useMediaLibrary({ enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [usage, setUsage] = useState('all'); // all | unused
  const [sort, setSort] = useState('newest');
  const [debouncedQ, setDebouncedQ] = useState('');
  const reqId = useRef(0);
  const cursor = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = useCallback((cur) => ({
    limit: PAGE_SIZE, q: debouncedQ || undefined, usage: usage === 'unused' ? 'unused' : undefined, sort: sort === 'newest' ? undefined : sort, cursor: cur || undefined,
  }), [debouncedQ, usage, sort]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listMedia(params(null));
      if (id !== reqId.current) return;
      setItems(Array.isArray(res?.data) ? res.data : []);
      setMeta(res?.meta || null);
      cursor.current = res?.meta?.has_more ? res.meta.next_cursor : null;
    } catch (e) {
      if (id !== reqId.current) return;
      setError(describeApiError(e, 'تعذر تحميل المكتبة'));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const loadMore = useCallback(async () => {
    if (!cursor.current || loadingMore) return;
    const id = reqId.current;
    setLoadingMore(true);
    try {
      const res = await adminApi.listMedia(params(cursor.current));
      if (id !== reqId.current) return;
      setItems((l) => mergePage(l, Array.isArray(res?.data) ? res.data : []));
      setMeta(res?.meta || null);
      cursor.current = res?.meta?.has_more ? res.meta.next_cursor : null;
    } catch (e) {
      if (id === reqId.current) setError(describeApiError(e, 'تعذر تحميل المزيد'));
    } finally {
      setLoadingMore(false);
    }
  }, [params, loadingMore]);

  return {
    items, setItems, meta, loading, loadingMore, error, q, setQ, usage, setUsage, sort, setSort,
    hasMore: Boolean(meta?.has_more), reload: load, loadMore,
    addUploaded: (asset) => setItems((l) => prependUnique(l, asset)),
    patchItem: (id, changes) => setItems((l) => l.map((a) => (a.id === id ? { ...a, ...changes } : a))),
    removeItem: (id) => setItems((l) => l.filter((a) => a.id !== id)),
  };
}
