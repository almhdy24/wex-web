// Versioned runtime cache names for the service worker. Pure helpers so they can be unit tested.
export const CACHE_PREFIX = 'wex-';

export const CACHE_KINDS = ['catalog-products', 'catalog-taxonomy', 'public-api', 'product-images'];

/** @param {string} buildId e.g. "1.0.0-ab12cd3" */
export function cacheName(buildId, kind) {
  return `${CACHE_PREFIX}v${buildId}-${kind}`;
}

/** @param {string} buildId */
export function currentCacheNames(buildId) {
  return CACHE_KINDS.map((kind) => cacheName(buildId, kind));
}

/** Names of wex-* caches that do not belong to the current build (workbox precache caches are left alone). */
export function staleCacheNames(existing, buildId) {
  const keep = new Set(currentCacheNames(buildId));
  return existing.filter((n) => n.startsWith(CACHE_PREFIX) && !keep.has(n));
}
