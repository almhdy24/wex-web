# Performance baseline and Round C.7 changes

Measured 2026-12-06 from the owner's phone in Sudan (Termux, curl, 5 runs per URL, new connection per run; median
of runs 2-5 = "warm", run 1 = "cold"). Cloudflare edge for Sudan: **AMS (Amsterdam)**, HTTP/2 (h3 advertised),
TLS 1.3. Origin: HelioHost (Plesk, PHP 8.5). No browser tools were used; client-side numbers come from the
production build (gzip per file) and from a jsdom harness with a fake fixed network delay.

## 1. Live timing (before; nothing deployed yet)

| URL | connect+TLS ms | cold TTFB | warm TTFB | warm total | bytes on wire | encoding | cf-cache-status | Cache-Control |
|---|---|---|---|---|---|---|---|---|
| `/` (HTML) | 306 | 663 | 628 | 634 | 2,758 | br | DYNAMIC | public, max-age=60, must-revalidate |
| `/assets/index-*.js` | 292 | 428 | 418 | 575 | 91,253 | br | HIT | max-age=14400 |
| `/assets/vendor-react-*.js` | 290 | 440 | 439 | 473 | 61,325 | br | HIT | max-age=14400 |
| `/assets/index-*.css` | 286 | 458 | 502 | 523 | 18,527 | br | HIT | max-age=14400 |
| `/fonts/IBMPlexSansArabic-Regular.ttf` (preloaded) | | | | | **235,924** | **none** | EXPIRED | max-age=14400 |
| `/fonts/IBMPlexSansArabic-SemiBold.ttf` (preloaded) | | | | | **244,616** | **none** | EXPIRED | max-age=14400 |
| product image `.jpg` (full) | 439 | 591 | 439 | 722 | 255,828 | none | MISS | max-age=14400 |
| `/api/v1/health` (no DB) | 349 | 664 | 654 | 655 | 0 | | DYNAMIC | no-store |
| `/api/v1/app-config` | 276 | 590 | 607 | 608 | 858 | gzip | DYNAMIC | public, max-age=60, swr=300 |
| `/api/v1/products?per_page=12` | 308 | 665 | 590 | 590 | 1,703 | gzip | DYNAMIC | public, max-age=60, swr=120 |
| `/api/v1/products/{slug}` | 269 | 632 | 600 | 600 | 824 | gzip | DYNAMIC | **no-store** |
| `/api/v1/shop` | 257 | 583 | 663 | 663 | 908 | gzip | DYNAMIC | public, max-age=60 |
| `/api/v1/categories` | 287 | 661 | 603 | 603 | 223 | gzip | DYNAMIC | public, max-age=60 |

Owner's single cold run (same phone): home HTML TTFB 0.998 s (connect+TLS 0.296 s); `/api/v1/products` TTFB 1.636 s
(connect+TLS 0.636 s, ~1.0 s server time).

Reading the table:
* A new connection costs ~290 ms (DNS ~5 ms, TCP ~125 ms, TLS ~160 ms) before any byte.
* An edge **HIT** answers in ~430 ms TTFB, so one round trip to AMS is ~140 ms.
* Everything that goes to the origin (HTML and every API call) answers in ~590-665 ms: **~200-250 ms more than a HIT**,
  even `/health`, which does no work at all. The server's own work is small on a warm request (products
  590 ms vs health 654 ms); the cost is the trip Cloudflare-AMS to HelioHost plus PHP start. Cold requests (first
  after idle) were ~1.0 s server time in the owner's run: PHP/opcache and DB warm-up.
* Cloudflare caches **no HTML and no API** (`DYNAMIC`): Cloudflare does not cache JSON or HTML by default, whatever
  the origin's Cache-Control says. Static assets HIT, but the browser keeps them only 4 h (`max-age=14400` is
  Cloudflare's Browser Cache TTL overriding the origin's `max-age=31536000, immutable`).

## 2. Ranked causes (biggest first, measured)

1. **Fonts: 480 KB of uncompressed TTF preloaded on every first visit** (two 236-245 KB files, no compression).
   At a realistic 2-4 Mbit/s that is 1-2 s of bandwidth competing with the JS. Fixed: WOFF2 subsets, 57-61 KB each
   (-76%), preload 480 KB -> 117 KB.
2. **Every uncached request costs ~600-660 ms** (HTML and all API calls go to origin; Cloudflare caches none).
   Owner action (section 5) for the edge; server cache added for product list/detail/related (cold 7/11 DB queries
   -> 0 on repeat, invalidated on admin save).
3. **Request waterfall** (jsdom harness, every request 600 ms):
   * every page's data started only after its JS chunk loaded **and** React 19's Suspense reveal throttle
     (`FALLBACK_THROTTLE_MS = 300` in react-dom production): page data at +300 ms even with instant JS;
   * home: the hero/strip banners started only after the 7 home requests finished: **+930 ms** (one extra round trip);
   * product page: "related" started after the product answered: **+1044 ms**;
   * `/shop` and `/app-config` were requested twice on home;
   * the home showed a skeleton until **all 7** home requests finished.
   Fixed: early requests from the main bundle (all home requests now start at +0-6 ms), shared answers, related
   by URL slug, each URL once.
4. **First-visit splash screen** gated the page on `/auth/refresh` + `/shop` (~600-900 ms from Sudan) plus a 240 ms
   exit animation. Removed on the web.
5. **No saved copy across visits**: the in-memory cache was empty on every page load, and an anonymous visit's 401 on
   `/auth/refresh` wiped it anyway (`swrCache.clear()` on every start). Fixed: public catalog copies persist
   (bounded), sign-in/out drops personal entries only; the home renders its saved copy at once.
6. **JS**: the storefront first load carried the admin shell, admin copy, the admin API client and every lucide icon
   (admin included), plus desktop-only chrome and rarely shown widgets. Home route JS 214.5 KB -> 166.6 KB gzip.
7. **Animations on the critical path**: page fade-in 250 ms, card rise 300 ms + 40 ms per card stagger, Reveal
   300 ms, cart total count-up 600 ms (showing wrong numbers). All capped at 150 ms, no delays, count-up removed.
8. **Service worker** precached 209 files including 56 admin chunks: every shopper downloaded the admin in the
   background after the first visit. Admin chunks, splash images and fonts are no longer precached.
9. Cards loaded the 36 KB `_thumb.jpg` while a 23 KB `_480.webp` exists: switched.

Not a cause: the product list API payload (12 items = 13.6 KB raw, ~3 KB gzip, budget 25 KB), list N+1 (images are
loaded in one query), response compression (gzip/br on).

## 3. Before / after

| Metric | Before | After | How measured |
|---|---|---|---|
| Fonts preloaded on first visit | 480,540 B (2 x TTF, uncompressed) | 118,032 B (2 x WOFF2) | file sizes |
| Home route JS (all chunks, gzip) | 214.5 KB / 27 chunks | 166.6 KB / 39 chunks | build manifest closure (`scripts/check-bundle-budget.mjs`) |
| Catalog route JS | 219.5 KB | 174.5 KB | same |
| Product route JS | 219.2 KB | 175.6 KB | same |
| Cart route JS | 209.8 KB | 160.0 KB | same |
| Checkout route JS | 212.9 KB | 170.2 KB | same |
| Home: products request start (600 ms fake network) | +300 ms | +3 ms | jsdom waterfall |
| Home: hero banner request start | +931 ms | +5 ms | jsdom waterfall |
| Product: related request start | +1044 ms | +0 ms (with product) | jsdom waterfall |
| Duplicate requests on home | `/shop` x2, `/app-config` x2 | none | jsdom waterfall |
| `GET /products?per_page=12` DB queries | 7 every time | 7 cold, 0 cached | `CatalogPerfTest` (DBQuery events) |
| `GET /products/{slug}` DB queries | 11 every time | 11 cold, 0 cached | same |
| `GET /products/{slug}` Cache-Control | no-store | public, max-age=60 + ETag (304) | same |
| Splash gate (first visit) | auth + shop (~600-900 ms) + 240 ms | none | code |
| Shopper background precache | 209 files (56 admin) | storefront only | live sw.js / vite config |

**Live after upload** (2026-12-06, build `2065f12`, same phone, same method, before Cloudflare rules):

| URL | before: bytes on wire / warm TTFB | after: bytes on wire / warm TTFB | note |
|---|---|---|---|
| `/` HTML | 2,758 B / 628 ms | 2,824 B / 635 ms (median of 8) | origin, not edge-cached (owner action 4) |
| main JS `index-*.js` | 91,253 B / 418 ms | 66,743 B / 433 ms | -27% bytes |
| `vendor-react-*.js` | 61,325 B | 63,366 B | unchanged (React) |
| main CSS | 18,527 B | 7,820 B | -58% bytes |
| font Regular (preloaded) | 235,924 B uncompressed | 56,912 B WOFF2 | -76% |
| font SemiBold (preloaded) | 244,616 B uncompressed | 61,120 B WOFF2 | -75% |
| card image | 35,988 B `_thumb.jpg` | 23,308 B `_480.webp` | -35% |
| `/api/v1/health` | 654 ms | 617 ms (median of 8) | origin distance unchanged |
| `/api/v1/products?per_page=12` | 590 ms | 640 ms | still `DYNAMIC`: needs owner action 3 |
| `/api/v1/products/{slug}` | 600 ms, no-store | 658 ms, public max-age=60 + ETag | cacheable now |
| `/api/v1/shop`, `/categories` | 663 / 603 ms | 719 / 631 ms | `DYNAMIC` |

First-visit bytes for the 2 preloaded fonts + main JS + React + main CSS: 636.4 KB before, 250.0 KB after (-61%). API latency is unchanged, as
expected: Cloudflare still sends every API call to the origin until the cache rules in section 5 are added, and the
browser cache is still forced to 4 h (`max-age=14400`, owner action 1).

Found by the live check: Apache mod_deflate appends `-gzip` to the ETag, so `If-None-Match` never matched and every
revalidation downloaded the full body (all catalog endpoints, also before this round). Fixed in `HttpCache::matches`
(wex-api `8862af0`, needs the next API upload).

**Budget not met**: home first-load JS target 150 KB gzip, measured 166.6 KB. React (65.8 KB) + React Router
(33.5 KB, measured alone) are 99 KB of the total; getting the app code under ~50 KB needs per-page copy splitting or
a smaller router, which was not done in this round. The build fails if any route grows past its ceiling
(home 168, catalog 176, product 178, cart 162, checkout 172 KB).

## 4. What changed (files)

Web: `src/app/prefetch.js` + `src/main.jsx` (early requests), `src/api/client.js` (shared early answers, timeout),
`src/api/catalog.js` (shared in-flight), `src/utils/swrCache.js` (bounded persisted public copies, `clearPersonal`),
`src/context/AuthContext.jsx`, `src/pages/store/HomePage.jsx` (cached-first), `ProductDetailPage.jsx` (related in
parallel), `src/layouts/StoreLayout.jsx` (no splash, lazy widgets and desktop chrome), `src/app/router.jsx` (lazy
admin layout), `src/admin/errorHook.js` (admin wording out of the storefront bundle), `src/context/ToastContext.jsx`
(lazy details dialog), `vite.config.js` (no forced icon chunk, manifest, SW precache list), `src/sw.js` (font cache),
`public/fonts/*.woff2`, `src/styles/global.css`, `index.html`, motion CSS, `CartPage.jsx`, `ProductCard.jsx`,
checkout files, `scripts/check-bundle-budget.mjs`.
API: `app/Libraries/CatalogCache.php`, `app/Filters/CatalogCacheBump.php`, `app/Config/Filters.php`,
`ProductController.php`.

Font subsets were made with (fontTools 4.68):
```
pyftsubset IBMPlexSansArabic-<W>.ttf --flavor=woff2 --layout-features='*' \
  --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200B-200F,U+2010-2027,U+202A-202F,U+2030-205E,U+2066-2069,U+20AC,U+2122,U+2190-2199,U+2212,U+2215,U+25CC,U+FB50-FDFF,U+FE70-FEFF"
```
Every non-ASCII character in `src/` and `docs/copy` is covered (checked against the original cmap).

## 5. Owner actions (Cloudflare and cPanel; NOT done, nothing assumed)

Cloudflare dashboard, wex-technology.com:
1. **Caching > Configuration > Browser Cache TTL: "Respect Existing Headers"** (today it forces 4 h on every asset,
   replacing `max-age=31536000, immutable` on the hashed `/assets/*` and the fonts).
2. **Caching > Cache Rules > Create rule "static"**: URI path starts with `/assets/` or `/fonts/` or
   `/uploads/products/` -> Eligible for cache, Edge TTL: respect origin (or 1 month), Browser TTL: respect origin.
3. **Cache Rules > "public catalog API"** (GET only): URI path in `/api/v1/products`, `/api/v1/categories`,
   `/api/v1/brands`, `/api/v1/shop`, `/api/v1/app-config`, `/api/v1/content/home-sections`, or starts with
   `/api/v1/products/` but NOT ending in `/user-state` -> Eligible for cache, Edge TTL **60 s**, **Bypass cache when the
   request has an `Authorization` header or a cookie named `wex_refresh_token`** (signed-in requests). Never cache
   `/api/v1/orders*`, `/cart*`, `/quote*`, `/me*`, `/auth/*`, `/admin/*`, `/internal/*`, `/promotions*`.
   Expected effect: ~600 ms -> ~430 ms TTFB for those calls from Sudan (edge HIT instead of origin).
4. **HTML shell**: Cache Rule for `/` and `/products/*` and `/catalog` with Edge TTL 60 s, bypass on the
   `wex_refresh_token` cookie. Saves ~200 ms on the first byte of every page view.
5. **Speed > Optimization**: Brotli on (already served), **HTTP/3 on**, **Early Hints on**, **0-RTT on**,
   **Rocket Loader off**, Auto Minify off (the build is already minified).
6. **Purge** after uploading this build: Caching > Configuration > Purge Everything (fonts changed name; old 4 h
   copies otherwise linger).

cPanel / HelioHost:
7. PHP: confirm **opcache is enabled** for PHP 8.5 (Select PHP Version > Extensions > opcache). The cold ~1 s server
   time in the owner's run is consistent with cold PHP; there is nothing in the repo that can turn it on.
8. Keep `writable/cache` writable: the new catalog cache uses CodeIgniter's file cache there.

Prerendering / static generation: the host has no build step and no long-running process (docs/HOSTING-LIMITS.md).
Product, catalog and store pages already get server-side meta from the API (`.htaccess` rule 3b) and the store
pages are static HTML (rule 3c); full static generation of product pages was not added.

## 6. Re-measure after upload (same commands as the baseline)

```
B=https://wex-technology.com
for u in / /api/v1/products?per_page=12 /api/v1/products/<slug> /api/v1/shop /fonts/IBMPlexSansArabic-Regular.woff2; do
  for i in 1 2 3 4 5; do curl -sS -m 20 -o /dev/null -H 'Accept-Encoding: br, gzip' \
    -w "%{time_appconnect} %{time_starttransfer} %{time_total} %{size_download}\n" "$B$u"; done; done
curl -sS -m 5 -o /dev/null -D - "$B/api/v1/products/<slug>" | grep -iE '^(cache-control|etag|cf-cache-status|age)'
```
