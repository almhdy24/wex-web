# WEX personal data map (final state, Phase 5)

Based only on code in wex-api (migrations, models, services, filters, Config), wex-web (`src`, `index.html`, `package.json`) and wex-app (`pubspec.yaml`, `AndroidManifest.xml`, `lib`), branch feat/release-v1. Not legal advice. "Retention" is what the code does; "owner" means the value is a setting or a business decision listed in `docs/OWNER-INPUT.md`.

The policies live in the database (table `pages`, seeded once by the production upgrade request and edited in the admin under Pages; the website and the app contain no policy text) and the Play Data safety answers (`docs/PLAY-CONSOLE-ANSWERS.md`) are written from this file. The privacy page must state what this file lists, so when the code changes: change this file, then edit the privacy page in the admin, then the Play answers, then re-check the Play URLs `/privacy`, `/delete-account` and `/terms`. The owner values the pages print (`{{legal_entity}}`, `{{contact_email}}`, `{{grace_days}}`, `{{retention_days}}`, `{{hosting_country}}` and the rest) are edited in the admin settings card `بيانات السياسات` (API `policy_values`); `grace_days` and `retention_days` are the real deletion settings.

Cron tasks (`CronRunner`, one external tick; `docs/HOSTING-LIMITS.md`): `orders:expire`, `push:work`, `push:reminders`, `alerts:sweep`, `search:reindex`, `accounts:purge`, `mail:send`, `integrity:check`, `retention:sweep` (daily), `cache:purge` (hourly), `orders:review-timeout`, `cache:suggestions`.

## 1. What is collected (data inventory)

| # | Data | Collected where | Stored | Purpose | Who can access | Retention (code) | Deletion |
|---|---|---|---|---|---|---|---|
| 1 | Name | Google profile, email-code signup, `PATCH /me` | `users.name` | Account, order contact | Owner; admin/staff | Until account deletion | Purge: tombstone row named "حساب محذوف" while orders reference it, row removed when none |
| 2 | Email | Google profile, email-code login | `users.email`; copies in `otp_codes.email`, `email_outbox.to_email` | Login identity, codes, order emails | Owner; admin | Until account deletion | Purge anonymises `users.email` to `deleted+<id>@deleted.invalid`; deletes `otp_codes` (incl. `delete:` keys) and `email_outbox` rows for the email |
| 3 | Phone (required at checkout, optional in profile) | Checkout `contact_phone`, `PATCH /me` | `users.phone`; `orders.delivery_phone`; web localStorage `wex_saved_contact_phone` (forgotten after 90 days and on sign-out) | Delivery and payment contact | Owner; admin/staff | `users.phone` until deletion; order phone until deletion | Purge nulls `users.phone`, blanks `orders.delivery_phone` |
| 4 | Google account id | Google sign-in/link | `users.google_id` | Login | Backend | Until deletion or unlink | Purge nulls it; `POST /me/unlink-google` (web account page) |
| 5 | Avatar URL (Google picture link only) | Google token payload | `users.avatar_url` | UI | Owner; admin | Until deletion | Purge nulls it |
| 6 | Role, active flag, last_login_at, email_notifications, price_lock flag, timestamps | Server | `users.*` | Access control, preferences | Admin | Until deletion | Purge sets `purged_at`/`deleted_at`, clears last_login_at, deactivates |
| 7 | Delivery address | Checkout (delivery type) | `orders.delivery_address` | Fulfilment | Owner; admin/staff | Until deletion | Purge sets NULL (order kept anonymised) |
| 8 | Order note (max 500) | Checkout | `orders.customer_note` | Fulfilment | Owner; staff | Until deletion | Purge sets NULL |
| 9 | Orders: items (snapshot), quantities, totals, status, order number, delivery type, courier name/phone (staff), coupon code and discount, idempotency key, events | Checkout, admin | `orders`, `order_items`, `order_events` | Service, accounting | Owner; staff | See section 3 | Purge strips name/phone/address/note/courier/cancel reason/idempotency key and event notes; keeps order number, items, totals, status, dates, coupon code. After `order_retention_days` (completed/cancelled/expired only) items and events are removed, totals stay |
| 10 | Coupon redemptions | Order with coupon | `coupon_redemptions` (user_id, order_id) | Enforce coupon limits | Backend | Until deletion | Purge deletes the rows (coupon code on the order stays) |
| 11 | Bank-transfer receipt image | Customer upload `proof_image` (web file input; app system gallery picker) | File `writable/uploads/proofs/*` (private, re-encoded), `payment_proofs.file_path` | Manual payment verification | Owner and staff through the authenticated stream endpoint | Until deletion | Purge deletes row, then unlinks the file |
| 12 | Sender name, reference number, review note | Receipt form, staff review | `payment_proofs.sender_name/.reference_number/.review_note/.reviewed_by` | Verify payment | Owner; staff | Until deletion | Deleted with the proof row |
| 13 | Session metadata: IP (<=45), user agent (<=255), token hash | Auth endpoints | `refresh_tokens.ip/.user_agent/.token_hash` | Session security, rotation | Backend | 30 days after expiry or revocation (`retention:sweep`) | Revoked at deletion request; rows deleted by purge |
| 14 | Session token on the client | Server sets HttpOnly cookie `wex_refresh_token` (web); non-browser clients (X-Client native) get it in the body | Web: cookie (and localStorage fallback keys if cookie unavailable); app: `flutter_secure_storage` | Stay signed in | Device owner | Access token 15 min, refresh 30 days (`.env.example` JWT_*), max lifetime 180 days | Sign-out clears; deletion request revokes server side |
| 15 | One-time codes: email, HMAC of the code, attempts, IP | `POST /auth/email/request`, `POST /account/deletion-code` | `otp_codes.*` | Email login, deletion re-authentication | Backend | Valid 10 minutes, 5 attempts; rows deleted after 2 days | Purge deletes the user's rows |
| 16 | Code in the email body (never the subject) | Mail send | Recipient inbox; Resend; with `MAIL_DRIVER=log` (dev only, refused in production) a file in `writable/logs/emails/` | Deliver the code | Recipient; Resend | Log files 7 days | Purge removes dev mail files for the email |
| 17 | Email outbox (recipient, subject, template, payload, status) | Order and account emails | `email_outbox.*` | Async email | Backend | Sent/failed/skipped rows 30 days | Purge deletes by user id and by email |
| 18 | In-app notifications (titles mention order numbers) | Server events | `notifications.*` | Notification centre | Owner | Read ones 180 days; unread kept; user can delete one | Purge deletes all of the user's |
| 19 | Push subscriptions: FCM token or Web Push endpoint + keys, device label, user agent, locale, app version, topics, failure stats | `POST /push/subscriptions` | `push_subscriptions.*` | Push delivery | Owner (`GET /push/subscriptions`); backend | Inactive rows 90 days | Purge deletes; unsubscribe deletes one |
| 20 | Notification preferences | Preferences endpoints | `notification_preferences.*` (order_updates, payment_updates, price_alerts, announcements, price_lock) | Respect opt-ins | Owner | Until deletion | Purge deletes |
| 21 | Push outbox payloads | Server | `push_outbox.*` | Delivery queue | Backend | Sent/failed rows 30 days | Purge deletes by notification and subscription |
| 22 | Wishlist | Wishlist endpoints (web, app) | `wishlist_items` (user_id, product_id) | Saved products | Owner | Until deletion | Purge deletes |
| 23 | Product alerts (back in stock, price target) | Alerts endpoints | `product_alerts` (user_id, product_id, type, target_price) | Notify the customer | Owner; admin demand view | Until deletion | Purge deletes |
| 24 | Audit log (staff actions): actor id, action, entity, details, IP | Admin actions | `audit_logs.*` | Accountability | Admin | IP dropped after 90 days; entry stays | Purge clears actor id and IP for the user and blanks entries that mention the user or email |
| 25 | Admin idempotency keys (staff broadcast composer) | Admin | `admin_idempotency_keys` | Prevent double send | Backend | Purged by `retention:sweep` when expired | Staff data only |
| 26 | Rate-limit keys (md5 of IP / user id) | `ThrottleFilter` | CI4 cache `writable/cache` | Abuse protection | Backend | Cache files deleted after 2 hours | Expires |
| 27 | Application logs on the server | Server | `writable/logs/log-*.log` | Diagnostics | Operators | 14 days | n/a |
| 28 | Public ticker (`/recent-purchases`) | Derived from orders | none stored separately | Social proof | Public | 30-day window | Contains product, thumbnail, time only |
| 29 | Promotion views/clicks | `POST /promotions/{id}/events` | `promotions.views/.clicks` counters | Marketing stats | Admin | Until removed | No personal data |
| 30 | Web local data | Browser | localStorage/sessionStorage: cart, checkout draft, saved phone, cached profile `wex_user`, recent searches, compare, UI prefs | UX | Device owner | Draft, saved phone and cached profile cleared on sign-out (`clearPersonalData`); everything cleared after a deletion request | Browser storage |
| 31 | App local data | Device | `flutter_secure_storage` (session token); `shared_preferences` (cart, flags); `cached_network_image` disk cache of product images | UX | Device owner | Token cleared on sign-out; all cleared on uninstall | OS app data |

## 2. Third parties (what the code really does)

| Party | What is sent | Where in code |
|---|---|---|
| Google Identity Services | Web: the login page loads `https://accounts.google.com/gsi/client` (IP and browser reach Google). App: `google_sign_in`. API: fetches Google public keys from `https://www.googleapis.com/oauth2/v3/certs` (no user data sent) to verify the `id_token`. | `LoginPage.jsx`, `pubspec.yaml`, `GoogleAuthService.php` |
| Firebase Cloud Messaging (Google) | App: `firebase_core` + `firebase_messaging` (Google creates the FCM token). API sends the token plus notification title/body (may contain an order number) to `https://fcm.googleapis.com/v1/projects/{id}/messages:send`, authenticated with a service account; only when `FCM_ENABLED=true`. | `FcmProvider.php`, `.env.example` |
| Browser push services (Chrome, Firefox, Apple) | Web Push payload encrypted to the endpoint the browser chose | `WebPushProvider.php`, `sw.js` |
| Resend (email) | Production transport `MAIL_TRANSPORT=resend_api` posts to `https://api.resend.com/emails` over HTTPS: recipient, sender, subject, HTML and text body (code included for login and deletion mails). `smtp` transport is for development. Replaces the earlier sendmail/log transports. | `app/Libraries/Mailer.php`, `.env.example` |
| HelioHost (hosting) | Runs the PHP API, database, uploaded files, logs and the static web build. Receives all traffic. Server country: owner fact (`hosting_country`) | `wex-api/docs/DEPLOY_HELIOHOST.md`, `docs/HOSTING-LIMITS.md` |
| Fonts | `@fontsource/tajawal` is a bundled package; no Google Fonts request | `package.json`, `index.html` |
| Payments | No payment SDK or gateway: payment is a manual bank transfer; the shop's account details are shown after the order | `package.json`, `pubspec.yaml`, payment-accounts routes |
| Analytics, crash reporting, ads | None. Verified: no gtag/Sentry/Crashlytics/Firebase Analytics/Hotjar/pixel/ads SDK in `index.html`, `package.json`, `pubspec.yaml`, `android/`; `firebase_core` is only the FCM prerequisite. Guarded by `src/__tests__/data-safety-guards.test.js` | rg over the three repos |

## 3. Retention (values from code and settings)

| What | Window | Source |
|---|---|---|
| Account data | until deletion | `AccountPurgeService` |
| Deletion grace period | setting `account_deletion_grace_days`, default 14, allowed 1 to 90 (owner confirms) | `AccountDeletionService::graceDays` |
| Anonymised orders reduced to totals | setting `order_retention_days`, default 365 (placeholder), allowed 30 to 3650, counted from the order date, only for completed/cancelled/expired orders (owner confirms) | `AccountPurgeService::retentionDays`, `AccountDataModel::reduceOrders` |
| Sessions (refresh tokens) | 30 days after expiry/revocation | `RetentionService::WINDOWS` |
| One-time codes | expire 10 min, deleted after 2 days | `OtpService`, `RetentionService` |
| Email outbox, push outbox | 30 days (sent/failed/skipped) | `RetentionService` |
| Inactive push subscriptions | 90 days | `RetentionService` |
| Read notifications | 180 days | `RetentionService` |
| Audit log IP | 90 days (entry stays) | `RetentionService` |
| Mail log files (dev log driver) | 7 days | `RetentionService` |
| Application log files | 14 days | `RetentionService` |
| Cache files | 2 hours (hourly `cache:purge`) | `RetentionService` |
| Media trash | purged by `retention:sweep` | `MediaService::purgeTrashed` |
| Admin idempotency keys, email usage counters | expiry / 14 days | `RetentionService` |

Chunked: at most 500 rows per table and tick; a backlog drains over several ticks.

## 4. Deletion and export

Web, signed in: account page, security tab: `POST /account/deletion-code` (code mailed), then `DELETE /account/request-deletion {code}` (or `{id_token}` for Google). Web, public: `/delete-account/request` (the form; the stored page at `/delete-account` links to it): `POST /account/deletion-request {email}` then `POST /account/deletion-request/confirm {email, code}`; the first step answers the same whether or not the email exists. App: see the app account screen; the stored delete-account page must describe only what exists.

Request: sets `deletion_requested_at` and `deletion_scheduled_at = now + grace days`, revokes all sessions. Signing in or `POST /account/cancel-deletion` cancels it (login also notifies the owner). `accounts:purge` (cron) purges accounts past the date; legacy `DELETE /me` runs the same purge. The purge waits while the user has a confirmed, ready-for-pickup or out-for-delivery order, and cancels unpaid orders (pending payment, payment review) first.

Deleted by the purge: name, email, phone, Google id, avatar URL, order address/phone/note/courier, receipt files and rows, notifications, push subscriptions and outbox, preferences, wishlist, alerts, sessions, one-time codes, email outbox, coupon redemptions, audit actor id/IP and mentions.

Kept, anonymised: orders (order number, items, totals, status, dates, coupon code); a PII-free tombstone user row ("حساب محذوف", `deleted+<id>@deleted.invalid`, inactive) while orders refer to it. After `order_retention_days`, totals only.

Export: `GET /account/export` (5 per hour) returns JSON: profile, deletion status, latest 500 orders (summary and item count, not line items), addresses derived from orders, wishlist, alerts, notification preferences. Web account page, security tab, "download my data". The app has no export screen.

Not covered by server deletion: data on the user's device (web storage is cleared by the clients on sign-out and after a deletion request; app data goes on sign-out or uninstall), and copies already delivered to third parties (emails in inboxes, Google, push services).

## 5. Android permissions and SDKs (wex-app)

- Declared in `android/app/src/main/AndroidManifest.xml`: `android.permission.INTERNET`, `android.permission.POST_NOTIFICATIONS` only (re-checked at Phase 5). Debug/profile manifests add INTERNET only. `<queries>`: PROCESS_TEXT (Flutter default). Plugin manifests merged at build time are not verified here (no build run); check the merged manifest in Phase 5.2.
- Not declared: CAMERA, READ_MEDIA_*, READ/WRITE_EXTERNAL_STORAGE, location, contacts, phone state, advertising ID. `image_picker` uses `ImageSource.gallery` (system picker) and `flutter_image_compress` re-encodes before upload.
- Notification permission is requested lazily (first order or notification settings).
- SDKs (pubspec): `flutter_riverpod`, `dio`, `go_router`, `flutter_secure_storage`, `shared_preferences`, `flutter_animate`, `cached_network_image`, `image_picker`, `flutter_image_compress`, `google_sign_in`, `firebase_core`, `firebase_messaging`, `flutter_local_notifications`, `url_launcher`, `intl`, `lucide_icons_flutter`, `path_drawing`, `collection`. Analytics/crash/ads SDKs: none.
- `applicationId` is `com.wextechnology.wex_app`; the app's production origin defaults to `https://wex-technology.com` (`lib/app/env.dart`); the owner confirms both.
- Web runtime deps: `react`, `react-dom`, `react-router-dom`, `lucide-react`, `@fontsource/tajawal`; service worker `sw.js` (Web Push, caching).

## 6. Resolution of the Phase 0 gaps

1. Order address/phone/note/courier/idempotency key: fixed (anonymised).
2. Receipt files and rows: fixed (deleted).
3. Push subscriptions, notifications, preferences, push outbox: fixed (deleted).
4. Refresh tokens, OTP records, email outbox, audit actor/IP: fixed (deleted or cleared); no purge job gap: fixed (`retention:sweep`, `accounts:purge`).
5. Plain-text mail logs: OTP no longer in subjects; the log driver redacts codes in production and is refused in production (Resend is the production transport).
6. Data export endpoint: fixed (`GET /account/export`).
7. Client-side local data: web fixed (`clearPersonalData` on sign-out, wipe after a deletion request). App: sign-out clears the token; `LocalKeys.deletionExtraKeys` exists; verify in Phase 4B.
8. App deletion entry point: OPEN (Phase 4B). The stored page `/delete-account` (static HTML from the server) serves as the Play Console web URL.
9. Privacy-consent record: not implemented; not required by the current flows.
10. Admin deactivation (`PATCH /admin/users/{id}/status`) erases nothing: unchanged by design.
