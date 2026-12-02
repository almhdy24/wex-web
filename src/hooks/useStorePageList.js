import { useEffect, useState } from 'react';
import { api } from '../api/client';

const TTL_MS = 60000;
/** @type {{at: number, promise: Promise<{slug: string, title: string}[]|null>}|null} */
let shared = null;

function loadList() {
  if (!shared || Date.now() - shared.at > TTL_MS) {
    shared = {
      at: Date.now(),
      promise: api.get('/pages/overrides')
        .then((res) => (Array.isArray(res?.data) ? res.data : null))
        .catch(() => null),
    };
  }
  return shared.promise;
}

/** Forgets the shared list (tests). */
export function resetStorePageList() {
  shared = null;
}

/**
 * Active store pages from GET /pages/overrides ([{slug,title,updated_at}]), shared by the footer and the account
 * page. null until loaded or when the request fails: callers then show their default links.
 * @returns {Record<string, string>|null} slug -> stored title
 */
export default function useStorePageList() {
  const [titles, setTitles] = useState(/** @type {Record<string, string>|null} */ (null));
  useEffect(() => {
    let alive = true;
    loadList().then((list) => {
      if (!alive || !list) return;
      setTitles(Object.fromEntries(list.filter((p) => p && p.slug).map((p) => [p.slug, p.title || ''])));
    });
    return () => { alive = false; };
  }, []);
  return titles;
}
