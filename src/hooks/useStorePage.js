import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { noteSnapshot } from '../net/evidence.js';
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

    const finish = async (page, fromCache) => {
      const hasEn = await probeEn(page.lang);
      if (alive) setState({ status: 'ready', page, cached: fromCache, hasEn });
    };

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
          noteSnapshot(typeof cached.cached_at === 'number' ? cached.cached_at : null);
          return finish(cached, true);
        }
        setState({ status: 'error', message: err?.message || '' });
        return null;
      });
    return () => { alive = false; };
  }, [slug, lang, attempt]);

  return [state, reload];
}
