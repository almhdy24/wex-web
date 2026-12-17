// Early requests (Round C.7 perf). Runs in the main bundle BEFORE React renders, so a route's public catalog data
// is requested in parallel with the route's own JS chunk (and React's Suspense reveal), not after it mounts.
// The pages ask for the very same endpoints a moment later and get these answers (client.js prefetchGet/takeWarm).
// Only public catalog GETs: never cart, orders, price locks or anything per user.
// Keep these strings equal to what the pages request: src/__tests__/perf-waterfall.test.jsx checks it.
import { isDataSaver } from '../utils/dataSaver';
import { prefetchGet } from '../api/client';

/** @returns {string[]} endpoints the page at `pathname` (+ `search`) requests first */
export function earlyRequests(pathname, search = '') {
  const out = ['/shop', '/announcements'];
  if (pathname === '/') {
    out.push(
      '/products?per_page=24',
      '/products?type=laptop&per_page=1', '/products?type=phone&per_page=1', '/products?type=accessory&per_page=1',
      '/brands', '/content/home-sections',
      '/promotions?placement=home_hero&platform=web', '/promotions?placement=home_strip&platform=web',
    );
  } else if (/^\/products\/[^/]+\/?$/.test(pathname)) {
    const slug = encodeURIComponent(decodeURIComponent(pathname.split('/')[2]));
    out.push(`/products/${slug}`, '/shipping-zones');
    if (!isDataSaver()) out.push(`/products/${slug}/related`);
  } else if (pathname === '/products' || pathname === '/catalog') {
    out.push('/brands');
    if (!search || search === '?') out.push('/products?sort=newest&limit=12', '/products/facets');
  } else if (pathname === '/checkout' || pathname === '/cart') {
    out.push('/shipping-zones');
  }
  return out;
}

export function prefetchRoute(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return;
  try {
    // Data Saver: the pages already skip optional requests; early requests are only the ones they make anyway
    earlyRequests(loc.pathname, loc.search).forEach((e) => prefetchGet(e));
  } catch {
    /* never block the start */
  }
}
