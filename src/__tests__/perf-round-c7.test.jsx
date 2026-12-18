// @vitest-environment jsdom
// Round C.7 speed contract, measured (not guessed):
//  - request waterfall: a route's public data starts with the app (early requests), in parallel, each URL once;
//  - cached-first: the home renders its saved copy at once and refreshes in the background; nothing personal persists;
//  - no artificial delays on the critical path (lint over the source);
//  - checkout: one primary action with the total, labelled steps, known phone skips the contact step, notes collapsed.
import React from 'react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { normalizeSudanPhone } from '../utils/formatters';
import { earlyRequests } from '../app/prefetch';

const SRC = resolve(__dirname, '..');
const read = (p) => readFileSync(join(SRC, p), 'utf8');
const D = 300; // every fake request takes 300 ms

const answer = (u) => {
  if (u.includes('/auth/refresh')) return [401, { success: false, error: { code: 'UNAUTHORIZED' } }];
  if (/\/products\/[^/?]+\/related/.test(u)) return [200, { success: true, data: [] }];
  if (/\/products\/[^/?]+$/.test(u) && !u.includes('facets')) return [200, { success: true, data: { id: 1, slug: 'dell-5320', name: 'Dell', price_sdg: 1000, images: [], specs: {} } }];
  if (u.includes('/products')) return [200, { success: true, data: [{ id: 7, slug: 'p7', name: 'HP 440', price_sdg: 500, type: 'laptop' }], meta: { total: 1 } }];
  return [200, { success: true, data: /categories|brands|promotions|sections|announcements|zones|purchases/.test(u) ? [] : {} }];
};

/** viaMain: boot like the browser (main.jsx: early requests, then render); otherwise render the App alone, which is
 * what an in-app navigation looks like (no early requests: the page's own code must be parallel). */
async function waterfall(route, { viaMain = true } = {}) {
  vi.resetModules();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.pushState({}, '', route);
  const t0 = performance.now();
  const log = [];
  vi.stubGlobal('fetch', vi.fn((url) => {
    const u = String(url?.url || url).replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1/, '');
    log.push({ at: performance.now() - t0, u });
    const [st, b] = answer(u);
    return new Promise((r) => setTimeout(() => r(new Response(JSON.stringify(b), { status: st, headers: { 'Content-Type': 'application/json' } })), D));
  }));
  let unmount = () => {};
  if (viaMain) {
    document.body.innerHTML = '<div id="root"></div>';
    await import('../main.jsx');
    unmount = () => { document.body.innerHTML = ''; };
  } else {
    const { default: App } = await import('../app/App.jsx');
    render(<App />);
  }
  await new Promise((r) => setTimeout(r, 2400));
  cleanup();
  unmount();
  vi.unstubAllGlobals();
  const first = log[0]?.at ?? 0;
  return log.map((x) => ({ ...x, at: Math.round(x.at - first) }));
}

describe('request waterfall (fake 300 ms network)', () => {
  it('home: catalog data and both banners start together with the app, each URL once', async () => {
    const log = await waterfall('/');
    const starts = Object.fromEntries(log.map((x) => [x.u, x.at]));
    if (process.env.WF_DEBUG) process.stdout.write(JSON.stringify(log) + '\n');
    for (const e of earlyRequests('/')) expect(starts[e], e).toBeLessThan(150); // before: products +300, banners +930
    expect(earlyRequests('/')).toHaveLength(7);
    expect(log.filter(({ u }) => /[?&]per_page=1(?:&|$)/.test(u))).toEqual([]);
    const counts = log.reduce((m, x) => ({ ...m, [x.u]: (m[x.u] || 0) + 1 }), {});
    const dup = Object.entries(counts).filter(([u, n]) => n > 1 && !u.includes('/auth/'));
    expect(dup).toEqual([]); // before: /shop and /app-config twice
  }, 20000);

  it('product page without early requests (in-app navigation): product, zones and related start together', async () => {
    const log = await waterfall('/products/dell-5320', { viaMain: false });
    const at = (u) => log.find((x) => x.u === u)?.at;
    // relative to the product request itself (no early requests here, so the page decides)
    expect(at('/products/dell-5320/related') - at('/products/dell-5320')).toBeLessThan(150); // before: +300 (after the product)
    expect(Math.abs(at('/shipping-zones') - at('/products/dell-5320'))).toBeLessThan(150);
  }, 20000);

  it('early requests are public catalog reads only', () => {
    const all = ['/', '/products/x', '/products', '/catalog', '/cart', '/checkout'].flatMap((p) => earlyRequests(p));
    all.forEach((e) => expect(e).not.toMatch(/orders|cart|quote|price-lock|\/me\b|auth|notifications|wishlist|user-state/));
  });
});

describe('cached-first rendering', () => {
  beforeEach(() => { vi.resetModules(); window.localStorage.clear(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('home shows the saved copy at once (no skeleton) while the refresh is still on the wire', async () => {
    window.localStorage.setItem('wex_swr_v1', JSON.stringify({ home_v1: { timestamp: Date.now(), data: { products: [{ id: 9, slug: 'saved-1', name: 'جهاز محفوظ', price_sdg: 100, type: 'laptop' }], brands: [], liveTypes: ['laptop'], homeSections: [], shopInfo: null } } }));
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))); // the network never answers
    window.history.pushState({}, '', '/');
    const { default: App } = await import('../app/App.jsx');
    render(<App />);
    expect((await screen.findAllByText('جهاز محفوظ', {}, { timeout: 3000 })).length).toBeGreaterThan(0);
  });

  it('only public keys persist; orders and other personal data stay in memory', async () => {
    const { swrCache, PERSISTED } = await import('../utils/swrCache');
    swrCache.set('my_orders', [{ id: 1 }]);
    swrCache.set('pdp_x', { product: { id: 1 } });
    const disk = JSON.parse(window.localStorage.getItem('wex_swr_v1'));
    expect(Object.keys(disk)).toEqual(['pdp_x']);
    ['my_orders', 'cart', 'price_lock', 'order_5', 'me'].forEach((k) => expect(PERSISTED.test(k), k).toBe(false));
    // sign-in/out (and an anonymous start whose refresh is 401) drops personal entries only
    swrCache.clearPersonal();
    expect(swrCache.get('my_orders')).toBeNull();
    expect(swrCache.get('pdp_x')?.data?.product?.id).toBe(1);
    expect(read('context/AuthContext.jsx')).not.toMatch(/swrCache\.clear\(\)/);
  });
});

// ---- no artificial delays on the critical path ----
const files = (dir) => readdirSync(join(SRC, dir)).flatMap((n) => {
  const p = join(dir, n);
  return statSync(join(SRC, p)).isDirectory() ? files(p) : [p];
});
// setTimeout that is allowed in store code, with why (timers for feedback, debounce, retries; none holds content back)
const ALLOWED_TIMERS = {
  'pages/store/CheckoutPage.jsx': 3, // draft save debounce, focus after step change, focus request
  'pages/store/ProductDetailPage.jsx': 1, // "added" tick after add-to-cart
  'pages/store/FavoritesPage.jsx': 1, // undo window
  'pages/store/NotificationsPage.jsx': 1, // undo window
  'pages/store/OrderDetailPage.jsx': 2, // copied tick, status refresh pacing
  'hooks/useIdleTimer.js': 2, // admin idle logout
  'hooks/useFacets.js': 1, // filter debounce
  'api/client.js': 3, // refresh lock wait, per-call timeout, early-answer expiry (prefetch)
};

describe('no artificial delays (lint)', () => {
  it('no new setTimeout in store pages, hooks, layouts or the API layer', () => {
    const found = {};
    ['pages/store', 'hooks', 'layouts', 'api'].flatMap(files).filter((f) => /\.(jsx?|tsx?)$/.test(f)).forEach((f) => {
      const n = (read(f).replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').match(/setTimeout\(/g) || []).length;
      if (n) found[f] = n;
    });
    const extra = Object.entries(found).filter(([f, n]) => n > (ALLOWED_TIMERS[f] || 0));
    expect(extra).toEqual([]);
  });
  it('no splash gate, no count-up totals, no staggered or slow entrance on the critical path', () => {
    expect(read('layouts/StoreLayout.jsx')).not.toMatch(/SplashScreen|isAppReady/);
    files('pages/store').forEach((f) => expect(read(f), f).not.toMatch(/useCountUp/));
    expect(read('motion/Stagger.module.css')).not.toMatch(/animation-delay:\s*calc/);
    expect(read('components/products/ProductCard.module.css')).not.toMatch(/animation-delay:\s*calc|wexRise\s+[2-9]\d\dms/);
    expect(read('motion/Reveal.module.css')).not.toMatch(/transition-duration:\s*[2-9]\d\dms/);
    expect(read('layouts/StoreLayout.module.css')).not.toMatch(/slideIn(Forward|Backward) var\(--motion-base/);
  });
  it('skeletons have no minimum display time: the home leaves the skeleton on the first answer', () => {
    const home = read('pages/store/HomePage.jsx');
    expect(home).not.toMatch(/min(imum)?(Display|Skeleton|Delay)|setTimeout/i);
  });
});

// ---- checkout ----
describe('checkout UX', () => {
  it.each([
    ['0912345678', '0912345678'], ['912345678', '0912345678'], ['+249912345678', '0912345678'],
    ['00249912345678', '0912345678'], ['249 91 234 5678', '0912345678'], ['٠٩١٢٣٤٥٦٧٨', '0912345678'], ['0123456789', '0123456789'],
  ])('phone %s -> %s', (input, out) => expect(normalizeSudanPhone(input)).toBe(out));

  it('one primary action with the step action and the total; labelled steps; no cart icon; notes collapsed', () => {
    const src = read('pages/store/CheckoutPage.jsx');
    expect(src.match(/type="submit"/g)).toHaveLength(1); // the duplicate inline "continue" is gone
    expect(src).not.toMatch(/>السابق</);
    expect(src).toMatch(/STEPS\[step - 1\]\.action/);
    expect(src).toMatch(/className=\{styles\.barTotal\}/);
    expect(src).toMatch(/showCart=\{false\}/);
    expect(src).not.toMatch(/<StickyBar hideOnInput/);
    ["'رقم التواصل'", "'الاستلام'", "'الدفع'"].forEach((l) => expect(src).toContain(l));
    expect(src).toMatch(/notesOpen \?/);
    expect(src).toMatch(/notes\.length > 0 && <span id="checkout-notes-count"/);
    const summary = read('components/store/CheckoutSummary.jsx');
    expect(summary.match(/value=\{totals\.total\}/g)).toHaveLength(1); // the total once
    expect(read('pages/store/CheckoutPage.module.css')).not.toMatch(/padding-block-end:\s*200px/);
  });
});
