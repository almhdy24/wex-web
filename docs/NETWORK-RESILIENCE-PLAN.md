# Network resilience plan (Round C.6): slow Sudan networks, Tommy restarts, app UX

Facts (measured 2026-12-02)
- Tommy: median outage about 2 min (recent about 1 min); last 90 days 11 outages, about 11 min (99.99%); worst old outage 283 min. Source: HelioNetworks/status issues.
- API latency from outside Sudan: 0.6 to 1.1 s (health 204 about 0.6 to 0.9 s, first request after idle up to 1.9 s).
- Complaint pattern: "no connection" with working internet. Causes: probe/timeout too strict (fixed in the hotfix), slow mobile TLS/connect, 502/503/timeouts treated as "no internet", content not kept on disk.

Principles
1. Never say "no internet" unless there is no network interface. Anything else is "slow" or "server busy".
2. Never block the screen. Show saved content first, refresh behind it.
3. Safe to retry = GET and idempotent POST (Idempotency-Key). Never auto-retry money actions without the key.
4. Fewer, smaller bytes beat faster servers on bad networks.
5. Measure first: own uptime and latency numbers, not guesses.

Phase 1: App states and timeouts (flutter, 1 agent)
- NetState adds `serverBusy` (network present, API answered 502/503/504 or timed out twice) with copy: "الخادم مشغول حاليًا. نعيد المحاولة تلقائيًا."
- Real requests: connect 15 s, send 20 s, receive 30 s; the 6 s "slow" banner stays; GET retry x3 with backoff 1/3/8 s and jitter; honour Retry-After on 503/429.
- Idempotency-Key on every order/payment POST (already present for orders: verify proof upload and coupon), retry allowed only with the same key.
- A visible "still loading" state after 6 s, cancel/back never blocked.
- Tests with fake_async: 503 then 200, timeout then 200, offline, serverBusy copy, no retry without key.

Phase 2: Disk cache (flutter)
- Persist SWR cache to disk (home, categories, brands, promotions, shop, trust points, last 30 viewed products, product details, similar lists, policy pages already cached) with `fetchedAt`; show "آخر تحديث قبل N دقيقة" when serving stale; size cap 20 MB, LRU, version key so a new app version drops the old format.
- Images: disk cache (cached_network_image), request the small WebP variants, data-saver switch in Account (low-res + no autoplay), prefetch only on Wi-Fi.
- Cold start offline shows cached home immediately.

Phase 3: Upload and payload weight
- Compress receipt photos (max 1600 px, quality 80, under 600 KB) before upload; progress bar; on failure keep the picked file and offer "أعد المحاولة" (resume by re-send with the same key).
- API: gzip/brotli on JSON (Apache mod_deflate in .htaccess), `fields`/lean list payloads for cards, page size 12, ETag on lists (304), Cache-Control on public GETs.

Phase 4: API side for Tommy (wex-api, 1 agent)
- Static snapshot: cron writes `public/snapshots/home.json`, `categories.json`, `products-top.json`, `shop.json` (atomic write, versioned, small) served by Apache with no PHP or DB. App and web read the snapshot when the API fails (5xx, timeout) and mark the data "نسخة احتياطية".
- `/health` stays 204 with no DB; add `Cache-Control: no-store`.
- Warm-up: cron every 5 min hits /health and one cheap catalog query; external monitor does the same.
- Maintenance mode returns 503 + Retry-After so clients show serverBusy, not an error.
- Slow query/log summary in cron_state (p95 per route) to find real hot spots on the shared CPU limit.

Phase 5: Order never lost
- When the API is unreachable at checkout, show "اطلب عبر واتساب": opens WhatsApp with a prefilled message (items, quantities, SDG total, name placeholder). Strings in strings.ar.json; number from cached shop settings.
- Web gets the same fallback.

Phase 6: Owner actions (no code)
- UptimeRobot (free) on https://wex-technology.com/api/v1/health every 5 min, alert by email/Telegram/WhatsApp; keep 90 days of history.
- Cloudflare free in front of the domain: Always Online/stale-while-revalidate for GETs, cache rules for /uploads/* and /snapshots/*, Brotli, HTTP/3. Keep API POST/PATCH/DELETE uncached. Check TLS mode Full (strict).
- HelioHost: confirm the account is on Tommy, check the dashboard for resource/CPU warnings, keep the cron at 5 min.
- Later if traffic grows: API on a steadier host, static files on Cloudflare R2/Pages.

Phase 7: Measure
- App sends (opt-in free, no PII) nothing; instead log locally the last 20 probe/request results behind SHOW_AUTH_DEBUG for closed testing.
- Owner reviews the UptimeRobot report weekly for the first month; decide on a host change only with 30 days of data.

Acceptance
- Airplane mode: cached home shows within 1 s of launch with the "آخر تحديث" line.
- 503 for 60 s: app shows serverBusy, recovers by itself, no duplicate order.
- 2G-like throttling (fake delay 8 s): screens show skeletons then content, no "no internet" message.
- Snapshot served while PHP is stopped.
