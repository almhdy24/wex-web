import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { useNetContext, useNetRetry } from '../net/NetProvider.jsx';
import { clearPageCache, readPageCache, writePageCache } from '../utils/storePage';

/**
 * @typedef {{slug: string, title: string, body: string, effective_date: string|null, updated_at: string, etag: string, lang: 'ar'|'en'}} StorePageData
 * @typedef {{status: 'loading'}
 *   | {status: 'ready', page: StorePageData, cached: boolean, hasEn: boolean}
 *   | {status: 'missing'}
 *   | {status: 'error', message: string}} StorePageState
 */

const endpoint = (slug, lang) => `/pages/${encodeURIComponent(slug)}?lang=${lang}`;

/** @param {unknown} v @returns {v is StorePageData} */
function isPage(v) {
  return Boolean(v) && typeof v === 'object' && typeof v.body === 'string' && typeof v.title === 'string';
}

/**
 * Loads one stored page. The browser HTTP cache revalidates with the ETag; the last good response is also kept
 * in localStorage so an offline visit shows it (marked as a saved copy), and a 304 reuses it.
 * hasEn is true only when the API actually served English text for this page.
 * @param {string} slug
 * @param {'ar'|'en'} lang
 * @returns {[StorePageState, () => void]}
 */
export default function useStorePage(slug, lang) {
  const [state, setState] = useState(/** @type {StorePageState} */ ({ status: 'loading' }));
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // The monitor comes from context (not the module singleton): child effects run before the provider registers it.
  const { monitor } = useNetContext();
  const stateRef = useRef(state);
  stateRef.current = state;
  // The network line's retry re-runs this fetch unless fresh data is already on screen.
  useNetRetry(() => {
    const cur = stateRef.current;
    if (cur.status !== 'ready' || cur.cached) reload();
  });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    const cached = readPageCache(slug, lang);

    const probeEn = (served) => {
      if (served === 'en') return Promise.resolve(true);
      if (lang === 'en') return Promise.resolve(false);
      return api.get(endpoint(slug, 'en'))
        .then((res) => res?.data?.lang === 'en')
        .catch(() => readPageCache(slug, 'en') !== null);
    };

    let fresh = false;
    const finish = async (page, fromCache) => {
      if (!fromCache) fresh = true;
      const hasEn = await probeEn(page.lang);
      if (alive) setState({ status: 'ready', page, cached: fromCache, hasEn });
    };

    // "View saved" on the network line: show the stored copy now (unless fresh data already arrived).
    // A page without a stored copy registers nothing, so the line offers no such button.
    const unregister = monitor && cached && typeof cached.cached_at === 'number' && typeof monitor.registerSaved === 'function'
      ? monitor.registerSaved(`page:${slug}:${lang}`, cached.cached_at, () => {
        // Immediate: no network probe for the English copy (the server may be the thing that is down).
        if (alive && !fresh) setState({ status: 'ready', page: cached, cached: true, hasEn: lang === 'en' || readPageCache(slug, 'en') !== null });
      })
      : null;

    const options = cached?.etag ? { headers: { 'If-None-Match': cached.etag } } : undefined;
    api.get(endpoint(slug, lang), options)
      .then((res) => {
        if (!alive) return null;
        const data = res?.data;
        if (!isPage(data)) { setState({ status: 'missing' }); return null; }
        const page = { ...data, lang: data.lang === 'en' ? 'en' : 'ar' };
        writePageCache(slug, lang, page);
        return finish(page, false);
      })
      .catch((err) => {
        if (!alive) return null;
        if (err?.status === 304 && cached) return finish(cached, false);
        if (err?.status === 404) {
          clearPageCache(slug, lang);
          setState({ status: 'missing' });
          return null;
        }
        if (cached) {
          return finish(cached, true);
        }
        setState({ status: 'error', message: err?.message || '' });
        return null;
      });
    return () => { alive = false; if (unregister) unregister(); };
  }, [slug, lang, attempt, monitor]);

  return [state, reload];
}
