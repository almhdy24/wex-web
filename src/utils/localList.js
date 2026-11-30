/** Small capped lists in localStorage (recent searches, recently viewed). Every access is guarded. */

/** @param {string} key @returns {unknown[]} */
export function readList(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** @param {string} key @param {unknown[]} list */
export function writeList(key, list) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/**
 * Puts `entry` first, removing an earlier equal entry, capped at `max`.
 * @template T
 * @param {T[]} list @param {T} entry @param {number} max @param {(a:T)=>string} idOf
 * @returns {T[]}
 */
export function pushRecent(list, entry, max, idOf = (x) => String(x)) {
  const id = idOf(entry);
  return [entry, ...list.filter((x) => idOf(x) !== id)].slice(0, max);
}

const SEARCH_KEY = 'wex_recent_searches';
const VIEWED_KEY = 'wex_recently_viewed';

/** @returns {string[]} */
export function getRecentSearches() {
  return readList(SEARCH_KEY).filter((x) => typeof x === 'string').slice(0, 6);
}

/** @param {string} term */
export function addRecentSearch(term) {
  const t = String(term || '').trim();
  if (t.length < 2) return getRecentSearches();
  const next = pushRecent(getRecentSearches(), t, 6, (x) => x.toLowerCase());
  writeList(SEARCH_KEY, next);
  return next;
}

export function clearRecentSearches() {
  writeList(SEARCH_KEY, []);
}

/**
 * Recently viewed keeps only public card fields.
 * @typedef {{id: number, slug: string, name: string, price_sdg: number, condition?: string, stock_status?: string, type?: string, image?: object|null, primary_image?: string|null, thumb_url?: string|null}} ViewedProduct
 * @returns {ViewedProduct[]}
 */
export function getRecentlyViewed() {
  return readList(VIEWED_KEY).filter((p) => p && typeof p === 'object' && p.slug).slice(0, 12);
}

/** @param {Record<string, any>} p */
export function addRecentlyViewed(p) {
  if (!p?.id || !p?.slug) return;
  const entry = {
    id: p.id, slug: p.slug, name: p.name, price_sdg: p.price_sdg, compare_at_sdg: p.compare_at_sdg ?? null,
    condition: p.condition, stock_status: p.stock_status, type: p.type,
    image: p.images?.[0] || p.image || null, primary_image: p.primary_image || null,
  };
  writeList(VIEWED_KEY, pushRecent(getRecentlyViewed(), entry, 12, (x) => String(x.id)));
}
