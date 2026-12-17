# WEX API inventory (Phase 0 recon)

Source: `wex-api/app/Config/Routes.php` (branch feat/release-v1). Clients searched: `wex-web/src` (store = **web**, admin SPA = **admin**) and `wex-app/lib` (**app**). Read-only recon, derived from code; request fields come from controllers/services/models (`allowedFields`), so treat optional fields as "seen in code" not a formal schema.

Conventions
- Base: `/api/v1`. Envelope for every JSON response: `{success, message, data, errors, meta}`; lists use `meta` pagination (`page, per_page, total...`) via `respondPaginated`. Errors: `{success:false, message, errors:{field:msg}}` (422 validation, 401/403/404/429).
- Auth column: `public`; `auth` = Bearer JWT (AuthFilter); `admin+staff` = `auth` + `role:admin,staff`; `admin` = `auth` + `role:admin`.
- `throttle:N,S` = rate limit N per S seconds per IP.
- Client column: `-` = no client in the three repos calls it.
- Admin routes inherit group filter `auth, role:admin,staff`; those marked admin add `role:admin`.

## 1. Ops / infra (not for end clients)

| Method | Path | Auth | Request | Response | Clients |
|---|---|---|---|---|---|
| GET, POST | `/api/install` (outside v1) | token `INSTALL_TOKEN` (404 if unset), throttle 20/600 | form/token | HTML installer | - (ops) |
| GET | `/ping` | public | - | `{status}` health | - (web has no call; ops only) |
| GET, POST | `/internal/cron` | `CRON_TOKEN` query `token`, throttle 12/60 | token | `{status, ran, skipped, seconds}` | - (hosting cron) |
| POST | `/internal/install` | `INSTALL_TOKEN`, throttle 5/600 | token | install result | - |
| POST | `/internal/upgrade` | `INSTALL_TOKEN`, throttle 5/600 | token | upgrade result | - |

## 2. Auth (public unless noted)

| Method | Path | Auth | Request | Response data | Clients |
|---|---|---|---|---|---|
| POST | `/auth/google` | public, throttle 30/60 | `id_token` | `{access_token, refresh_token?, expires_in, user}` + HttpOnly refresh cookie (refresh_token body only for non-cookie clients) | web, app |
| POST | `/auth/email/request` | public, throttle 10/3600 | `email` | `null` (always generic success) | web, app |
| POST | `/auth/email/verify` | public, throttle 10/600 | `email, code, name?` | same as google | web, app |
| POST | `/auth/testing-login` | non-production only | `email` | tokens | - (e2e/CI helpers in wex-web `e2e/`, scripts) |
| POST | `/auth/refresh` | refresh cookie or body token | `refresh_token?` | same as google | web, app |
| POST | `/auth/logout` | refresh cookie/body | `refresh_token?` | `null` | web, app |
| POST | `/auth/logout-all` | auth | - | `null` | web only |

## 3. Me (auth)

| Method | Path | Request | Response data | Clients |
|---|---|---|---|---|
| GET | `/me` | - | user `{id,name,email,phone,avatar_url,role,email_notifications,price_lock...}` | web, app |
| PATCH | `/me` | `name?` (min 2), `phone?` (normalised, nullable) | user | web, app |
| PATCH | `/me/preferences` | `email_notifications` (bool, required) | user | web, app |
| POST | `/me/link-google` | `id_token` | user | web only |
| POST | `/me/unlink-google` | - | user | web only |
| DELETE | `/me` | - | `null`; anonymises account (see DATA-MAP) | web only. **App has NO call (no in-app account deletion)** |

## 4. Customer orders (auth)

| Method | Path | Request | Response data | Clients |
|---|---|---|---|---|
| GET | `/orders` | `page, per_page` | paginated customer order list | web, app |
| POST | `/orders` (throttle 10/60) | `order_type` (pickup/delivery), `items[{product_id,quantity}]`, `contact_phone`, `shipping_zone_id` + `delivery_address` (delivery), `customer_notes?` (<=500), `coupon_code?`, header `Idempotency-Key` | created order (201) | web, app |
| GET | `/orders/{orderNumber}` | - | order detail with items, proofs, events | web, app |
| POST | `/orders/{n}/cancel` (10/60) | - | order | web, app |
| POST | `/orders/{n}/reorder` (10/60) | - | cart-ready items / result | web, app |
| POST | `/orders/{n}/payment-proof` (10/300) | multipart `proof_image` (file), `sender_name`, `reference_number` | proof record | web, app |
| GET | `/orders/{n}/payment-proof/{id}/image` | - | image bytes (owner or staff) | web (img fetch) ; app: no direct call found |

## 5. Notifications centre (auth)

| Method | Path | Request | Response data | Clients |
|---|---|---|---|---|
| GET | `/notifications` | `cursor?, type?` | list + cursor | web, app |
| GET | `/notifications/unread-count` | - | `{unread_count}` | web, app |
| PATCH | `/notifications/{id}/read` | - | notification | web, app |
| POST | `/notifications/{id}/read` | - | alias of PATCH | - |
| POST | `/notifications/mark-all-read` | - | `{updated}` | web, app |
| POST | `/notifications/read-all` | - | alias | - |
| GET | `/notifications/prefs` | - | `{order_updates, price_lock, promos}` | web, app |
| PUT | `/notifications/prefs` | `order_updates?, price_lock?, promos?` (bool) | prefs | web, app |
| DELETE | `/notifications/{id}` | - | `null` | web, app |

## 6. Push (auth, throttle 60/60)

| Method | Path | Request | Response data | Clients |
|---|---|---|---|---|
| GET | `/push/config` | - | `{vapid_public_key, enabled...}` | web only |
| GET | `/push/subscriptions` | - | device list | web only |
| POST | `/push/subscriptions` | `platform` (web/android), `provider` (webpush/fcm), `subscription{endpoint,keys}` or `token`/`endpoint_or_token`, `device_label?, locale?, app_version?, topics?` | saved sub | web, app |
| DELETE | `/push/subscriptions` | `endpoint_or_token` (or `endpoint`/`token`) | `{deleted}` | web, app |
| DELETE | `/push/subscriptions/{id}` | - | `{deleted:true}` | web only |
| GET | `/push/preferences` | - | prefs flags | web, app |
| PUT | `/push/preferences` | bool flags (`order_updates, payment_updates, price_lock, announcements, price_alerts...`) | prefs | web, app |
| POST | `/push/test` (10/60) | any | `{notification_id}` | web, app |

## 7. Public catalog and content

| Method | Path | Request | Response data | Clients |
|---|---|---|---|---|
| GET | `/shop` | - | shop settings (name, contact, rates, flags) | web, app |
| GET | `/categories` | - | list | web, app |
| GET | `/brands` | - | list | web, app |
| GET | `/spec-schema` | - | spec field schema | admin only (product form) |
| POST | `/cart/quote` (60/60) | `items[{product_id,quantity}], delivery_type?, shipping_zone_id?, coupon_code?` | availability, unit prices and SDG totals, 10 units maximum per product across lines | web, app |
| GET | `/promotions` | `placement, platform` | list | web, app |
| POST | `/promotions/{id}/events` (60/60) | `type` (view/click) | `null` | web, app |
| GET | `/products` | filters via query (`category, brand, q, type, condition, sort, page, per_page...`) | paginated products | web, app |
| GET | `/products/{slug}` | - | product detail; Round C: `price_sdg` is the final rounded integer (PriceService::finalSdg), `condition_grade` + `condition_grade_label` (جديد / حالة ممتازة / حالة جيدة جدًا / حالة جيدة) + `condition_grade_explain`, `condition_notes`, `included_items` | web, app |
| GET | `/shipping-zones` | - | zones | web, app |
| GET | `/announcements` | - | active announcements | web only |
| GET | `/recent-purchases` | - | anonymised ticker (`product_name, thumbnail, purchased_at`) | web only |
| GET | `/home-sections` | - | sections | app only |
| GET | `/faq` | - | faq items | app only |
| GET | `/pages` | - | page list | - |
| GET | `/pages/overrides` | - | `[{slug,title,updated_at}]` of active pages with a body (ETag, 60 s) | - |
| GET | `/pages/{slug}` | - | `{slug,title,body,effective_date,updated_at,etag,lang}`; `?lang=en`; ETag + max-age 300 | app |
| GET | `/pages/{slug}/html` | - | static HTML of the page (same as `/{slug}` for the 8 store pages) | - |
| GET | `/policies/values` | - | the 13 owner policy values (string or `{ar,en}`), ETag | - |
| GET | `/content/home-sections` | - | alias | web |
| GET | `/content/faq` | - | alias | - (removed; store reads the stored faq page) |
| GET | `/content/pages` | - | alias list | web |
| GET | `/content/pages/overrides` | - | alias | web |
| GET | `/content/pages/{slug}` | - | alias | web |

## 8. Admin and staff (`/admin/...`, admin+staff). Client: admin SPA (web repo) unless stated

| Method | Path | Role | Request | Response | Client |
|---|---|---|---|---|---|
| GET | `/admin/dashboard` | admin+staff | - | KPI counters, queues, low stock; `exchange_rate` only for admin (omitted for staff) | admin |
| GET | `/admin/activity` | admin+staff | `since, limit<=50` | feed + cursor (bell polling 30s) | admin |
| GET | `/admin/alerts` | admin+staff | `limit<=50, cursor, type` | demand per product: product_id/name/slug, type, waiting_count, oldest_at (no PII); meta next_cursor | admin |
| GET | `/admin/customers` | admin+staff | `limit<=50, cursor, q, is_active` | customers: id,name,email,phone,orders_count,last_order_at,is_active,created_at; excludes purged; meta total | admin |
| GET | `/admin/orders` | admin+staff | `status, delivery_type, q (number/phone/name), date_from, date_to (Khartoum days), lock_before (UTC), sla_hours, has_coupon, sort=oldest (page mode), page/per_page OR cursor/limit<=50` | orders (customer, proofs[].uploaded_at, lock_expires_at); meta.total always, next_cursor/has_more in cursor mode | admin |
| GET | `/admin/orders/{n}` | admin+staff | - | full order, items, proofs, events | admin |
| PATCH | `/admin/orders/{n}/status` | admin+staff | `status, note?` | order | admin |
| POST | `/admin/orders/{n}/notes` (30/60) | admin+staff | `note` | event | admin |
| POST | `/admin/orders/{n}/lock` | admin+staff | `hours` | order | admin |
| POST | `/admin/orders/{n}/extend-lock` | admin+staff, throttle 30/60 | `hours` 1, 2 or 4 (else 422 `fields.hours`); only pending_payment / payment_review (409 otherwise); audited; customer notified `notify.lockExtended` 'تم تمديد مدة تثبيت السعر حتى {time}.' | order | admin (Round C 5.4) |
| POST | `/admin/orders/{n}/reset-orphan` | admin+staff | - | order | admin |
| POST | `/admin/orders/{n}/proofs/{id}/review` | admin+staff | `action` (approve/reject), `note?` | proof | admin |
| GET | `/admin/payment-accounts` | admin | - | list | admin |
| POST | `/admin/payment-accounts` | admin | `bank_name, account_name, account_number, branch?, notes?, is_active?, sort_order?` | account | admin |
| GET | `/admin/payment-accounts/{id}` | admin | - | account | - |
| PATCH | `/admin/payment-accounts/{id}` | admin | same fields | account | admin |
| DELETE | `/admin/payment-accounts/{id}` | admin | - | null | admin |
| PATCH | `/admin/payment-accounts/{id}/toggle` | admin | - | account | admin |
| POST | `/admin/payment-accounts/reorder` | admin | ordered ids | null | admin |
| GET | `/admin/announcements` | admin+staff | - | list | admin |
| POST | `/admin/announcements` | admin+staff | `kind,title,body,link_label,link_url,placement,starts_at,ends_at,is_active,is_dismissible,sort_order` | item | admin |
| GET | `/admin/announcements/{id}` | admin+staff | - | item | - |
| PATCH | `/admin/announcements/{id}` | admin+staff | same | item | admin |
| DELETE | `/admin/announcements/{id}` | admin+staff | - | null | admin |
| PATCH | `/admin/announcements/{id}/toggle` | admin+staff | - | item | admin |
| GET | `/admin/recent-purchases` | admin+staff | - | eligible orders (with order number) + `ticker_enabled` | admin |
| PATCH | `/admin/recent-purchases/{id}/toggle-hide` | admin+staff | - | item | admin |
| PATCH | `/admin/recent-purchases/settings` | admin+staff | `ticker_enabled` | settings | admin |
| GET | `/admin/home-sections` | admin+staff | - | list | admin |
| POST | `/admin/home-sections` | admin+staff | `key,title,source,source_value,limit,sort_order,is_active` | item | admin |
| GET | `/admin/home-sections/{id}` | admin+staff | - | item | - |
| PATCH | `/admin/home-sections/{id}` | admin+staff | same | item | admin |
| DELETE | `/admin/home-sections/{id}` | admin+staff | - | null | admin |
| PATCH | `/admin/home-sections/{id}/toggle` | admin+staff | - | item | admin |
| POST | `/admin/home-sections/reorder` | admin+staff | ordered ids | null | admin |
| GET | `/admin/faq` | admin+staff | - | list | - (removed screen; route kept until C.5) |
| POST | `/admin/faq` | admin+staff | `question,answer,sort_order,is_active` | item | - (removed screen; route kept until C.5) |
| GET | `/admin/faq/{id}` | admin+staff | - | item | - |
| PATCH | `/admin/faq/{id}` | admin+staff | same | item | - (removed screen; route kept until C.5) |
| DELETE | `/admin/faq/{id}` | admin+staff | - | null | - (removed screen; route kept until C.5) |
| PATCH | `/admin/faq/{id}/toggle` | admin+staff | - | item | - (removed screen; route kept until C.5) |
| POST | `/admin/faq/reorder` | admin+staff | ordered ids | null | - (removed screen; route kept until C.5) |
| GET | `/admin/pages` | admin+staff | - | list | admin |
| POST | `/admin/pages` | admin+staff | `slug,title,body,is_active` | item | admin |
| GET | `/admin/pages/{id}` | admin+staff | - | item | - |
| PATCH | `/admin/pages/{id}` | admin | `slug,title,body,title_en,body_en,effective_date,is_active` (keeps a revision) | item | admin |
| GET | `/admin/pages/{id}/revisions` | admin | - | last 10 previous versions | admin |
| POST | `/admin/pages/{id}/restore/{revisionId}` | admin | - | page | admin |
| DELETE | `/admin/pages/{id}` | admin+staff | - | null | admin |
| PATCH | `/admin/pages/{id}/toggle` | admin+staff | - | item | admin |
| GET | `/admin/promotions` | admin | - | list (with views/clicks) | admin |
| POST | `/admin/promotions` | admin | `placement,title,subtitle,badge_text,cta_label,action_type,action_value,layout,theme,image_alt,show_countdown,platform,priority,is_active,starts_at,ends_at` | item | admin |
| GET | `/admin/promotions/{id}` | admin | - | item | admin |
| PATCH | `/admin/promotions/{id}` | admin | same | item | admin |
| DELETE | `/admin/promotions/{id}` | admin | - | null | admin |
| PATCH | `/admin/promotions/{id}/toggle` | admin | - | item | admin |
| POST | `/admin/promotions/{id}/duplicate` | admin | - | item | admin |
| POST | `/admin/promotions/{id}/image` | admin | multipart `image` | item | admin |
| GET | `/admin/products` | admin | filters (`q,type,category,is_active,is_draft,needs_review,status=published|draft|archived|hidden|out,page`) | paginated; meta.total + meta.status_counts{published,draft,archived} | admin |
| POST | `/admin/products/{id}/restore` | admin | - | product (undo of a delete; an ARCHIVED product is restored with PATCH `{status:"published"}`) | admin |
| GET | `/admin/products/counts` | admin | - | counts per state (incl. published, draft, archived) | admin |
| POST | `/admin/products` | admin | `type,category_id,brand_id,name,slug,short_description,description,condition,price_aed,compare_at_price,specs/spec_data,subcategory,warranty_text,stock_quantity,is_active,is_featured,is_draft` | product | admin |
| GET | `/admin/products/{id}` | admin | - | product | admin |
| PATCH | `/admin/products/{id}` | admin | same | product | admin |
| DELETE | `/admin/products/{id}` | admin | - | null (soft) | admin |
| PATCH | `/admin/products/{id}/stock` | admin | `stock_quantity` | product | admin |
| POST | `/admin/products/{id}/accessories` | admin | `accessory_id` | links | admin |
| DELETE | `/admin/products/{id}/accessories/{accId}` | admin | - | null | admin |
| POST | `/admin/products/{id}/images` | admin | multipart `images[]`, `alt?` | images | admin |
| PUT | `/admin/products/{id}/images/order` | admin | `order[]` | images | admin |
| PATCH | `/admin/products/{id}/images/{imgId}` | admin | `alt, is_primary` | image | admin |
| DELETE | `/admin/products/{id}/images/{imgId}` | admin | - | null | admin |
| GET | `/admin/categories` | admin | - | list | admin |
| POST | `/admin/categories` | admin | `name_ar,name_en,slug,sort_order,is_active` | item | admin |
| GET | `/admin/categories/{id}` | admin | - | item | admin |
| PATCH | `/admin/categories/{id}` | admin | same | item | admin |
| DELETE | `/admin/categories/{id}` | admin | - | null | admin |
| GET | `/admin/brands` | admin | - | list | admin |
| POST | `/admin/brands` | admin | `name,slug,is_active` | item | admin |
| GET | `/admin/brands/{id}` | admin | - | item | admin |
| PATCH | `/admin/brands/{id}` | admin | same | item | admin |
| DELETE | `/admin/brands/{id}` | admin | - | null | admin |
| GET | `/admin/settings` | admin | - | key/value settings | admin |
| PATCH | `/admin/settings` | admin | settings map (email: email_enabled bool, email_templates_enabled {template:bool} merged, email_daily_limit, email_hourly_limit; hosting: disk_budget_mb, cron_time_budget_seconds, media_max_upload_files, media_max_assets; orders: review_sla_hours 1-720 default 72, max_open_orders 1-50 default 10; Round C: `price_rounding_step` 1-100000 default 5000 (retired alias `rounding_step_sdg`), `trust_points` max 3 {icon,title<=18,sub<=30,active}; banned phrases rejected 422) | settings | admin |
| GET | `/admin/setup-status` | admin | - | setup checklist (adds non-required `disk_warning` at 80% disk) | admin |
| GET | `/admin/hosting/status` | admin | - | hosting budget status | - |
| GET | `/admin/media` | admin+staff | query: limit,cursor,q,tag,usage,sort,trash | items + meta.next_cursor | - |
| POST | `/admin/media` | admin+staff | multipart `files[]` | {items,errors} | - |
| GET | `/admin/media/{id}` | admin+staff | - | asset + usage[] | - |
| PATCH | `/admin/media/{id}` | admin+staff | `alt_ar?, title?, tags?[]` | asset | - |
| GET | `/admin/media/{id}/usage` | admin+staff | - | [{type,id,label}] | - |
| DELETE | `/admin/media/{id}` | admin | - | null | - |
| POST | `/admin/media/{id}/restore` | admin | - | asset | - |
| GET | `/admin/email/status` | admin | - | quota status (today/hour counters, queue_depth, skipped, last_error) | - |
| POST | `/admin/email/test` | admin | - | {sent,to} | - |
| POST | `/admin/push/broadcast` | admin | body `title, body, link?, segment, scheduled_at?`; header `Idempotency-Key` (24h; replay => `Idempotent-Replayed: true`, other body => 409 IDEMPOTENCY_KEY_REUSED); `?dry_run=1` => `{targeted_users, push_reachable_users}` and nothing sent; throttle 20/60s | result | admin |
| GET | `/admin/push/stats` | admin | - | stats | admin |
| GET | `/admin/push/log` | admin | paging | log | admin |
| PUT | `/admin/push/settings` | admin | `push_enabled` | settings | admin |
| GET, DELETE | `/admin/push/fake-log` | admin, non-production only | - | fake provider log | - (e2e/CI only) |
| GET | `/admin/rates` | admin | `page, per_page` | rate history | admin |
| POST | `/admin/rates` | admin | `rate_sdg` | rate | admin |
| GET | `/admin/shipping-zones` | admin | - | list | admin |
| POST | `/admin/shipping-zones` | admin | `state_name_ar, fee_sdg, is_active` | item | admin |
| PATCH | `/admin/shipping-zones/{id}` | admin | same | item | admin |
| DELETE | `/admin/shipping-zones/{id}` | admin | - | null | admin |
| GET | `/admin/users` | admin | `role, is_active, q, page` | paginated users (name/email/phone) | admin |
| GET | `/admin/users/{id}` | admin | - | user | admin |
| PATCH | `/admin/users/{id}/role` | admin | `role` | user | admin |
| PATCH | `/admin/users/{id}/status` | admin | `is_active` | user | admin |
| GET | `/admin/audit-logs` | admin | `action` (comma list, `media_*` prefix), `user_id, entity, date_from, date_to` (Khartoum days), `cursor, limit<=50` or `page, per_page` | logs, `details` redacted server-side (secrets masked, bank numbers last 4); includes ip | admin |
| GET | `/admin/error-events/{ref}` | admin only, throttle 30/60 | `ref` = 32 hex from the customer's error toast (trimmed, lowercased; else 422 `fields.ref`); every lookup audited (`error_lookup`, ref only) | `{ref, created_at, method, path, status, exception_class, safe_message, user:{id,name}\|null, app_version, platform, duration_ms, repeat_count, hint_ar}`; 404 `NOT_FOUND` 'لا يوجد سجل لهذا الرقم...' when absent or older than 30 days (docs/contracts/error-event.json) | admin (error lookup) |
| GET | `/admin/error-events` | admin only, throttle 30/60 | `status, endpoint` (path prefix), `date_from, date_to` (Khartoum days), `app_version, platform`, `cursor, limit<=50` (newest first) | list of the same items; `meta {limit,next_cursor,has_more}` | admin (error lookup) |
| POST | `/admin/exports/log` | admin+staff | `entity: orders\|products, row_count, filters?` | audit entry `orders_exported`/`products_exported` (no PII; `q` stored as search=true); throttle 10/60s | admin |

## 8b. Phase 1 additions (release-v1; paths relative to `/api/v1`)

Client column = who calls it today (wex-web `src`, wex-app `lib`) or the phase that will adopt it. Formal request/response shapes live in `wex-api/docs/openapi.yaml`.

| Method | Path | Auth | Request | Response data | Clients |
|---|---|---|---|---|---|
| GET | `/health` | public, throttle 120/60 | - | 204 empty, no auth, no DB (app reachability probe) | app |
| GET | `/health/status` | public, throttle 60/60 | - | `{status:ok}` or 503 `{status:degraded}`, one DB round trip | ops/uptime |
| GET | `/version` | public, throttle 60/60 | - | `{commit, built_at, features[], spec_engine}`, no-store; no host/env/secrets | admin version guard |
| GET | `/app-config` | public, throttle 120/60 | - | min app version, maintenance, flags, `store_url` (empty = hide update button), `policy_urls` (privacy, terms, returns, delivery, delete_account, contact; default web pages, settings `policy_url_*` override); Round C: `trust_points` (<=3 active, each `{icon,title<=18,sub<=30,active}`), `store_address`, `price_lock_hours`; never the rounding step or rate | - (web Phase 2, app Phase 4) |
| POST | `/account/deletion-request` | public, throttle 5/3600 | `email` | generic success (emails a code) | - (web /delete-account Phase 2) |
| POST | `/account/deletion-request/confirm` | public, throttle 10/600 | `email, code` | deletion scheduled | - (web Phase 2) |
| POST | `/account/deletion-code` | auth, throttle 5/3600 | - | emails a re-auth code | - (web Phase 2, app Phase 4) |
| DELETE | `/account/request-deletion` | auth, throttle 10/600 | `code` or `id_token` | deletion scheduled (grace period) | - (web Phase 2, app Phase 4) |
| POST | `/account/cancel-deletion` | auth, throttle 10/600 | - | deletion cancelled | - (Phase 2/4) |
| GET | `/account/export` | auth, throttle 5/3600 | - | JSON export of own data | - (Phase 2/4) |
| GET | `/wishlist` | auth, throttle 120/60 | - | `{ids, items}` | - (web favourites are local-only today; Phase 2/4) |
| POST | `/wishlist` | auth, throttle 120/60 | `product_id` | item (idempotent) | - (Phase 2/4) |
| DELETE | `/wishlist/{productId}` | auth, throttle 120/60 | - | null | - (Phase 2/4) |
| GET | `/alerts` | auth, throttle 60/60 | - | own product alerts | - (Phase 2/4) |
| POST | `/alerts` | auth, throttle 60/60 | `product_id, type, target_price?` | alert | - (Phase 2/4) |
| DELETE | `/alerts/{id}` | auth, throttle 60/60 | - | null | - (Phase 2/4) |
| POST | `/coupons/validate` | auth, throttle 20/60 | `code, items, order_type, shipping_zone_id?` | discount preview or rejection reason | web, app |
| GET | `/products/facets` | public, throttle 120/60 | catalog filters | facet counts | - (Phase 2) |
| GET | `/products/compare` | public, throttle 120/60 | `ids` | spec comparison | - (Phase 2) |
| GET | `/products/{slug}/related` | public | - | related products | - (Phase 2) |
| GET | `/products/{id}/user-state` | public, optional Bearer, throttle 120/60 | - | `{wishlisted, alert}`; guests/unknown product: 200 with both false; `Cache-Control: private, no-store` | app (Round C 5.6) |
| GET | `/search/suggestions` | public, throttle 60/60 | `q` | suggestions | - (Phase 2/4) |
| GET | `/admin/coupons` | admin | paging | coupons | - (admin Phase 3) |
| POST | `/admin/coupons` | admin | coupon fields | coupon | - (admin Phase 3) |
| GET | `/admin/coupons/{id}` | admin | - | coupon + redemptions | - (admin Phase 3) |
| PATCH | `/admin/coupons/{id}` | admin | coupon fields | coupon | - (admin Phase 3) |
| DELETE | `/admin/coupons/{id}` | admin | - | null | - (admin Phase 3) |
| GET | `/admin/spec-schema` | admin+staff | - | full spec schema incl. hidden | - (admin Phase 3) |
| GET | `/admin/product-types` | admin+staff | - | product types | - (admin Phase 3) |
| POST | `/admin/product-types` | admin | type fields | type | - (admin Phase 3) |
| POST | `/admin/product-types/reorder` | admin | `ids` | null | - (admin Phase 3) |
| PUT | `/admin/product-types/{id}` | admin | type fields | type | - (admin Phase 3) |
| PATCH | `/admin/product-types/{id}` | admin | type fields | type | - (admin Phase 3) |
| PATCH | `/admin/product-types/{id}/hide` | admin | `hidden` | type | - (admin Phase 3) |
| DELETE | `/admin/product-types/{id}` | admin | - | null | - (admin Phase 3) |
| GET | `/admin/spec-fields` | admin+staff | `category_id?` | fields | - (admin Phase 3) |
| POST | `/admin/spec-fields` | admin | field definition | field | - (admin Phase 3) |
| POST | `/admin/spec-fields/reorder` | admin | `ids` | null | - (admin Phase 3) |
| PUT | `/admin/spec-fields/{id}` | admin | field definition | field | - (admin Phase 3) |
| PATCH | `/admin/spec-fields/{id}` | admin | field definition | field | - (admin Phase 3) |
| PATCH | `/admin/spec-fields/{id}/hide` | admin | `hidden` | field | - (admin Phase 3) |
| DELETE | `/admin/spec-fields/{id}` | admin | - | null | - (admin Phase 3) |
| GET | `/admin/spec-fields/{id}/options` | admin+staff | - | options | - (admin Phase 3) |
| POST | `/admin/spec-fields/{id}/options` | admin, throttle 30/60 | `value, label` | option (inline add, idempotent) | - (admin Phase 3) |
| POST | `/admin/spec-fields/{id}/options/reorder` | admin | `ids` | null | - (admin Phase 3) |
| PUT | `/admin/spec-options/{id}` | admin | option fields | option | - (admin Phase 3) |
| PATCH | `/admin/spec-options/{id}` | admin | option fields | option | - (admin Phase 3) |
| PATCH | `/admin/spec-options/{id}/hide` | admin | `hidden` | option | - (admin Phase 3) |
| DELETE | `/admin/spec-options/{id}` | admin | - | null | - (admin Phase 3) |

## 9. Server-rendered (non-JSON, outside `/api/v1`)

SEO meta HTML for crawlers/WhatsApp previews; used by crawlers/browsers, not by API clients.

| Method | Path | Auth | Request | Response | Clients |
|---|---|---|---|---|---|
| GET | `/` | public | - | HTML with meta | - (crawlers) |
| GET | `/products` | public | - | Canonical catalog HTML with meta | - (crawlers) |
| GET | `/catalog` | public | - | HTML with meta | - (crawlers) |
| GET | `/privacy` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/terms` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/returns` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/delivery` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/contact` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/faq` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/delete-account` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/about` | public | - | static HTML of the admin-edited page (`?lang=en`) | - (crawlers, Play) |
| GET | `/products/{slug}` | public | - | HTML with meta | - (crawlers) |
| GET | `/pages/{slug}` | public | - | HTML with meta | - (crawlers) |
| GET | `/sitemap.xml` | public | - | XML | - (crawlers) |
| GET | `/robots.txt` | public | - | text | - (crawlers) |

## Summary

- Route registrations in Routes.php: **223** after Phase 1 (was 175 at Phase 0; section 8b lists the additions; `php wex-api/tools/check_openapi_routes.php` fails if a route is missing here or in openapi.yaml). Phase 0 count: **175** (1 installer + 5 ops/ping + 7 auth (1 non-prod) + 6 me + 7 orders + 9 notifications + 8 push + 21 public catalog/content + admin block incl. 2 non-prod fake-log + 7 SEO + 404 override).
- Routes with **no client** (excluding ops and SEO): `POST /auth/testing-login` (CI/e2e only), `GET/DELETE /admin/push/fake-log` (e2e only), `POST /notifications/{id}/read` and `POST /notifications/read-all` (aliases), `GET /pages` (alias; web uses `/content/pages`), and admin GET-by-id for announcements, home-sections, faq, pages, payment-accounts (6 routes; admin SPA lists then edits from list data). Ops-only: `/api/install`, `/ping`, `/internal/cron|install|upgrade`.
- Web-only: logout-all, link/unlink google, DELETE /me, push config/subscriptions list/delete-by-id, announcements, recent-purchases, `/content/*` aliases, all `/admin/*`, `/spec-schema`.
- App-only: `/home-sections`, `/faq`, `/pages/{slug}` (non-content aliases).
- **Gap: app has no account deletion call** although API `DELETE /me` exists (Google Play policy requires in-app deletion path for apps with account creation).
- Alias pairs exist for content (`/x` and `/content/x`) and for notification read-all; web and app each use a different alias, so neither alias can be removed without changing a client.
