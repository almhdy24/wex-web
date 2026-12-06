import { api } from './client';
import { swrCache } from '../utils/swrCache';

/**
 * Public catalog reads beyond the plain list. Hosting budget (docs/HOSTING-LIMITS.md): GETs are cached in
 * memory for a short TTL on top of the HTTP cache, identical in-flight requests are shared by the client,
 * and nothing here polls.
 */

const TTL = { facets: 60_000, config: 300_000, schema: 300_000, related: 120_000, suggest: 60_000, compare: 60_000 };

/**
 * @template T
 * @param {string} key
 * @param {number} ttl
 * @param {() => Promise<T>} load
 * @returns {Promise<T>} the response envelope ({data, meta, ...}) as returned by the client
 */
const pending = new Map();
async function cached(key, ttl, load) {
  const hit = swrCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return /** @type {T} */ (hit.data);
  // callers that ask at the same moment share one request (the layout and the page both need app-config)
  if (pending.has(key)) return pending.get(key);
  const p = load().then((data) => { swrCache.set(key, data, ttl); return data; }).finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

/** @param {Record<string, string|number|boolean|null|undefined>} params */
function qs(params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const catalogApi = {
  /** GET /products/facets -> envelope.data = {total, facets[]} */
  getFacets(params, options = {}) {
    const key = `facets${qs(params)}`;
    return cached(key, TTL.facets, () => api.get(`/products/facets${qs(params)}`, options));
  },

  /** GET /products/compare?ids=1,2,3 -> {products[], rows[]} */
  getCompare(ids, options = {}) {
    const list = ids.join(',');
    return cached(`compare:${list}`, TTL.compare, () => api.get(`/products/compare${qs({ ids: list })}`, options));
  },

  /** GET /products/{slug}/related */
  getRelated(slug, options = {}) {
    return cached(`related:${slug}`, TTL.related, () => api.get(`/products/${encodeURIComponent(slug)}/related`, options));
  },

  /** GET /search/suggestions?q= -> {products[], brands[]} (callers debounce 300 ms) */
  getSuggestions(q, options = {}) {
    return cached(`suggest:${q.toLowerCase()}`, TTL.suggest, () => api.get(`/search/suggestions${qs({ q })}`, options));
  },

  /** GET /brands (cached 5 min) */
  getBrands(options = {}) {
    return cached('brands', TTL.config, () => api.get('/brands', options));
  },

  /** GET /app-config (cached 5 min) */
  getAppConfig(options = {}) {
    return cached('app-config', TTL.config, () => api.get('/app-config', options));
  },

  /** GET /spec-schema?type= -> data: schemas[], meta.condition_grades */
  getSpecSchema(type, options = {}) {
    return cached(`spec-schema:${type || ''}`, TTL.schema, () => api.get(`/spec-schema${qs({ type })}`, options));
  },
};

export const wishlistApi = {
  /** GET /wishlist -> {ids, items} */
  list() {
    return api.get('/wishlist');
  },
  add(productId) {
    return api.post('/wishlist', { product_id: productId });
  },
  remove(productId) {
    return api.delete(`/wishlist/${encodeURIComponent(productId)}`);
  },
};

export const alertsApi = {
  /** POST /alerts {product_id, type: 'back_in_stock'|'price_drop', target_price?} */
  create({ productId, type, targetPrice }) {
    return api.post('/alerts', {
      product_id: productId,
      type,
      ...(targetPrice ? { target_price: targetPrice } : {}),
    });
  },
};
