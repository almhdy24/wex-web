import { useEffect, useState } from 'react';
import { catalogApi } from '../api/catalog';
import { toFacetParams } from '../utils/catalogQuery';

/**
 * Facets (option lists with counts) for a filter state. One request per distinct state (cached 60 s by the
 * API module); `debounceMs` lets the mobile sheet wait for the shopper to stop tapping.
 *
 * @param {import('../utils/catalogQuery').CatalogState} state
 * @param {{enabled?: boolean, debounceMs?: number}} [opts]
 * @returns {{facets: any[], total: number|null, loading: boolean, error: Error|null}}
 */
export function useFacets(state, { enabled = true, debounceMs = 0 } = {}) {
  const [result, setResult] = useState({ facets: [], total: null, loading: enabled, error: null });
  const key = JSON.stringify(toFacetParams(state));

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setResult((r) => ({ ...r, loading: true, error: null }));
    const run = () => {
      catalogApi.getFacets(JSON.parse(key), { signal: controller.signal })
        .then((res) => {
          if (controller.signal.aborted) return;
          setResult({ facets: res?.data?.facets || [], total: res?.data?.total ?? null, loading: false, error: null });
        })
        .catch((err) => {
          if (controller.signal.aborted || err?.name === 'AbortError') return;
          setResult((r) => ({ ...r, loading: false, error: err }));
        });
    };
    const timer = debounceMs > 0 ? setTimeout(run, debounceMs) : null;
    if (!timer) run();
    return () => {
      if (timer) clearTimeout(timer);
      controller.abort();
    };
  }, [key, enabled, debounceMs]);

  return result;
}
