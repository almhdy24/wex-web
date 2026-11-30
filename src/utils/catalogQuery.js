/**
 * Catalog filter state <-> URL query string <-> API query.
 *
 * The same parameter names are used in the page URL and in GET /products and /products/facets, so a
 * filtered URL can be shared and the API sees exactly what the URL says:
 *   q, category, type, brand, condition, min_price_sdg, max_price_sdg, in_stock=1, featured=1,
 *   sort, spec[key]=a,b (select / multiselect / boolean), spec[key]=min-max (number / range).
 * Pagination is cursor based and lives in memory only, never in the URL.
 */

export const SORTS = ['newest', 'price_asc', 'price_desc', 'featured'];
export const DEFAULT_SORT = 'newest';

/** @typedef {{values?: string[], min?: number|null, max?: number|null}} SpecFilter */
/**
 * @typedef {object} CatalogState
 * @property {string} q
 * @property {string} category
 * @property {string} type
 * @property {string} brand
 * @property {string} condition
 * @property {number|null} minPrice
 * @property {number|null} maxPrice
 * @property {boolean} inStock
 * @property {boolean} featured
 * @property {string} sort
 * @property {Record<string, SpecFilter>} spec
 */

/** @returns {CatalogState} */
export function emptyCatalogState() {
  return {
    q: '', category: '', type: '', brand: '', condition: '',
    minPrice: null, maxPrice: null, inStock: false, featured: false,
    sort: DEFAULT_SORT, spec: {},
  };
}

const LEGACY_SORT = { 'price-low': 'price_asc', 'price-high': 'price_desc' };
const LEGACY_PRICE = {
  'under-400k': [null, 400000],
  '400k-800k': [400000, 800000],
  'over-800k': [800000, null],
};
const SPEC_KEY = /^spec\[([a-z0-9_]{1,40})\]$/;

function posInt(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function parseNumberRange(raw) {
  const m = /^(-?\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/.exec(raw);
  if (m && (m[1] !== undefined || m[2] !== undefined)) {
    return { min: m[1] !== undefined ? Number(m[1]) : null, max: m[2] !== undefined ? Number(m[2]) : null };
  }
  return null;
}

/**
 * @param {URLSearchParams} params
 * @returns {CatalogState}
 */
export function parseCatalogQuery(params) {
  const s = emptyCatalogState();
  s.q = (params.get('q') || params.get('search') || '').trim();
  s.category = params.get('category') === 'all' ? '' : (params.get('category') || '');
  s.type = params.get('type') === 'all' ? '' : (params.get('type') || '');
  s.brand = params.get('brand') === 'all' ? '' : (params.get('brand') || '');
  s.condition = params.get('condition') === 'all' ? '' : (params.get('condition') || '');
  s.minPrice = posInt(params.get('min_price_sdg'));
  s.maxPrice = posInt(params.get('max_price_sdg'));
  const preset = LEGACY_PRICE[params.get('price') || ''];
  if (preset && s.minPrice === null && s.maxPrice === null) [s.minPrice, s.maxPrice] = preset;
  if (s.minPrice !== null && s.maxPrice !== null && s.minPrice > s.maxPrice) [s.minPrice, s.maxPrice] = [s.maxPrice, s.minPrice];
  s.inStock = params.get('in_stock') === '1';
  s.featured = params.get('featured') === '1' || params.get('featured') === 'true';
  const sortRaw = LEGACY_SORT[params.get('sort') || ''] || params.get('sort') || DEFAULT_SORT;
  s.sort = SORTS.includes(sortRaw) ? sortRaw : DEFAULT_SORT;
  for (const [k, v] of params.entries()) {
    const m = SPEC_KEY.exec(k);
    if (!m || !v) continue;
    const range = parseNumberRange(v);
    if (range) {
      s.spec[m[1]] = range;
    } else {
      const values = [...new Set(v.split(',').map((x) => x.trim()).filter(Boolean))];
      if (values.length) s.spec[m[1]] = { values };
    }
  }
  return s;
}

function specToString(f) {
  if (f.values) return [...f.values].sort().join(',');
  const lo = f.min ?? '';
  const hi = f.max ?? '';
  return lo === '' && hi === '' ? '' : `${lo}-${hi}`;
}

/**
 * Canonical query: defaults omitted, keys in a fixed order, spec keys sorted, so equal states give an
 * equal string (stable cache keys and no history churn).
 * @param {CatalogState} state
 * @returns {URLSearchParams}
 */
export function serializeCatalogQuery(state) {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.category) p.set('category', state.category);
  if (state.type) p.set('type', state.type);
  if (state.brand) p.set('brand', state.brand);
  if (state.condition) p.set('condition', state.condition);
  if (state.minPrice !== null) p.set('min_price_sdg', String(state.minPrice));
  if (state.maxPrice !== null) p.set('max_price_sdg', String(state.maxPrice));
  if (state.inStock) p.set('in_stock', '1');
  if (state.featured) p.set('featured', '1');
  if (state.sort && state.sort !== DEFAULT_SORT) p.set('sort', state.sort);
  for (const key of Object.keys(state.spec).sort()) {
    const str = specToString(state.spec[key]);
    if (str) p.set(`spec[${key}]`, str);
  }
  return p;
}

/**
 * Parameters for GET /products/facets (no sort, no paging: counts depend on filters only).
 * @param {CatalogState} state
 * @returns {Record<string,string>}
 */
export function toFacetParams(state) {
  const p = serializeCatalogQuery({ ...state, sort: DEFAULT_SORT });
  return Object.fromEntries(p.entries());
}

/**
 * Parameters for GET /products.
 * @param {CatalogState} state
 * @param {{cursor?: string|null, limit?: number}} [paging]
 * @returns {Record<string,string|number>}
 */
export function toListParams(state, { cursor = null, limit = 12 } = {}) {
  const out = Object.fromEntries(serializeCatalogQuery(state).entries());
  out.sort = state.sort || DEFAULT_SORT;
  out.limit = limit;
  if (cursor) out.cursor = cursor;
  return out;
}

/** Stable identity of the filters (used to reset pagination and as the cache key). */
export function catalogKey(state) {
  return serializeCatalogQuery(state).toString();
}

/** @param {CatalogState} state */
export function hasActiveFilters(state) {
  return countActiveFilters(state) > 0;
}

/** Filters that narrow the list (the sort is not counted). */
export function countActiveFilters(state) {
  let n = 0;
  if (state.q) n++;
  if (state.category) n++;
  if (state.type) n++;
  if (state.brand) n++;
  if (state.condition) n++;
  if (state.minPrice !== null || state.maxPrice !== null) n++;
  if (state.inStock) n++;
  if (state.featured) n++;
  for (const f of Object.values(state.spec)) n += f.values ? f.values.length : 1;
  return n;
}

/**
 * Toggle one option of a select / multiselect / boolean field.
 * @param {CatalogState} state
 * @returns {CatalogState}
 */
export function toggleSpecValue(state, key, value) {
  const cur = state.spec[key]?.values || [];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  const spec = { ...state.spec };
  if (next.length) spec[key] = { values: next };
  else delete spec[key];
  return { ...state, spec };
}

/** @returns {CatalogState} */
export function setSpecRange(state, key, min, max) {
  const spec = { ...state.spec };
  if ((min === null || min === undefined) && (max === null || max === undefined)) delete spec[key];
  else spec[key] = { min: min ?? null, max: max ?? null };
  return { ...state, spec };
}

/**
 * Removable chips for the active filters. `facets` (from GET /products/facets) supplies the Arabic labels
 * of spec options; unknown values fall back to the raw value.
 * @param {CatalogState} state
 * @param {Array<{key:string,label:string,unit?:string|null,options?:Array<{value:string,label:string}>}>} [facets]
 * @param {{conditionLabel?: (v:string)=>string, categoryLabel?: (v:string)=>string, money?: (n:number)=>string}} [fmt]
 * @returns {Array<{id:string,label:string,next:CatalogState}>}
 */
export function activeFilterChips(state, facets = [], fmt = {}) {
  const chips = [];
  const conditionLabel = fmt.conditionLabel || ((v) => v);
  const categoryLabel = fmt.categoryLabel || ((v) => v);
  const money = fmt.money || ((n) => String(n));
  if (state.q) chips.push({ id: 'q', label: `«${state.q}»`, next: { ...state, q: '' } });
  if (state.category) chips.push({ id: 'category', label: categoryLabel(state.category), next: { ...state, category: '' } });
  if (state.type) chips.push({ id: 'type', label: categoryLabel(state.type), next: { ...state, type: '' } });
  if (state.brand) chips.push({ id: 'brand', label: state.brand, next: { ...state, brand: '' } });
  if (state.condition) chips.push({ id: 'condition', label: conditionLabel(state.condition), next: { ...state, condition: '' } });
  if (state.minPrice !== null || state.maxPrice !== null) {
    const label = state.minPrice !== null && state.maxPrice !== null
      ? `${money(state.minPrice)} - ${money(state.maxPrice)}`
      : state.minPrice !== null ? `من ${money(state.minPrice)}` : `حتى ${money(state.maxPrice)}`;
    chips.push({ id: 'price', label, next: { ...state, minPrice: null, maxPrice: null } });
  }
  if (state.inStock) chips.push({ id: 'in_stock', label: 'المتوفر فقط', next: { ...state, inStock: false } });
  if (state.featured) chips.push({ id: 'featured', label: 'الأبرز', next: { ...state, featured: false } });
  for (const key of Object.keys(state.spec).sort()) {
    const f = state.spec[key];
    const facet = facets.find((x) => x.key === key);
    if (f.values) {
      for (const v of f.values) {
        const opt = facet?.options?.find((o) => o.value === v);
        chips.push({ id: `spec:${key}:${v}`, label: opt?.label || v, next: toggleSpecValue(state, key, v) });
      }
    } else {
      const unit = facet?.unit ? ` ${facet.unit}` : '';
      const label = `${facet?.label || key}: ${f.min ?? ''}${f.min !== null && f.max !== null ? ' - ' : ''}${f.max ?? ''}${unit}`;
      chips.push({ id: `spec:${key}`, label, next: setSpecRange(state, key, null, null) });
    }
  }
  return chips;
}

/** Clears every filter but keeps the sort. */
export function clearFilters(state) {
  return { ...emptyCatalogState(), sort: state.sort };
}
