import { useCallback, useEffect, useRef, useState } from 'react';
import { describeApiError } from '../../api/errorMapper';
import { readList } from './customersLogic';

/**
 * Cursor-paged read-only list. `fetcher(cursor)` -> API envelope; `deps` key the filters (a change
 * restarts from the first page). The newest request wins (sequence guard). No polling.
 */
export default function useCursorList(fetcher, mapRow, deps) {
  const [rows, setRows] = useState([]);
  const [paging, setPaging] = useState({ nextCursor: null, hasMore: false, total: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const seq = useRef(0);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const load = useCallback(async (cursor = '') => {
    const mine = ++seq.current;
    if (cursor) setLoadingMore(true); else setLoading(true);
    setError(null);
    try {
      const page = readList(await fetchRef.current(cursor), mapRow);
      if (mine !== seq.current) return;
      setRows((prev) => (cursor ? prev.concat(page.rows) : page.rows));
      setPaging({ nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });
    } catch (e) {
      if (mine !== seq.current) return;
      setError(describeApiError(e, 'تعذر تحميل القائمة. حاول مجدداً.'));
    } finally {
      if (mine === seq.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [mapRow]);

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { rows, paging, loading, loadingMore, error, reload: () => load(''), more: () => load(paging.nextCursor || '') };
}
