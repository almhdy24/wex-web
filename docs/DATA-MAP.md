# WEX personal data map (Phase 0 recon)

Based only on code in wex-api (migrations, entities, services), wex-web (`src`), wex-app (`pubspec.yaml`, `AndroidManifest.xml`, `lib`). Branch feat/release-v1. Not legal advice; "Retention" is what code does, and "none in code" means no purge/cron exists.

Cron tasks that exist (`CronRunner`): `orders:expire`, `push:work`, `push:reminders`, `mail:send`, `integrity:check`. **None purge personal data.** No retention job exists for any table below.

## 1. Data inventory

| # | Data | Collected where | Stored (table.column / path) | Purpose | Who can access | Retention | Deletion path today |
|---|---|---|---|---|---|---|---|
| 1 | Name | Google profile (`name`), email-OTP signup (`name?`), `PATCH /me` | `users.name` | Account, order contact | Self (`GET /me`); admin (`/admin/users`, orders) | Until account delete | `DELETE /me` overwrites with "حساب محذوف" |
| 2 | Email | Google profile, OTP login | `users.email`; copies in `otp_codes.email`, `email_outbox.to_email` | Login identity, OTP and order emails | Self; admin | Until account delete (users); other tables forever | users: replaced with `deleted+{id}@deleted.invalid`. **otp_codes and email_outbox keep the real email** |
| 3 | Phone | `PATCH /me`, checkout `contact_phone` | `users.phone`; `orders.delivery_phone`; web localStorage `wex_saved_contact_phone` | Delivery contact | Self; admin/staff (order views, users) | Order phone forever | users.phone nulled; **orders.delivery_phone kept** (code comment: "for accounting") |
| 4 | Google ID | Google sign-in/link | `users.google_id` | Login | Backend only | Until delete/unlink | Nulled on delete; `POST /me/unlink-google` (web only) |
| 5 | Avatar URL (Google picture) | Google token payload `picture` | `users.avatar_url` (URL only, image stays at Google) | UI | Self; admin | Until delete | Nulled on delete |
| 6 | Role, active flag, last_login_at, email_notifications, price_lock, timestamps | Server | `users.*` | Access control, prefs | Admin | Until delete | users row soft-deleted (`deleted_at`), row remains |
| 7 | Delivery address | Checkout (delivery type) | `orders.delivery_address` (TEXT); order_items snapshot | Fulfilment | Owner; admin/staff | Forever | **Not deleted by `DELETE /me`** |
| 8 | Customer note | Checkout `customer_notes` (<=500) | `orders.customer_note` | Fulfilment | Owner; staff | Forever | **Not deleted** |
| 9 | Order history (items, totals, status, order number, idempotency key, courier name/phone set by staff) | Checkout, admin | `orders`, `order_items`, `order_events` (incl. `note`, `meta`, `actor_user_id`) | Service, accounting | Owner; staff | Forever | **Not deleted** (kept by user_id) |
| 10 | Payment proof image (transfer receipt, may show bank/account/name) | Customer upload `proof_image` (web file input, app gallery via `image_picker`) | File: `wex-api/writable/uploads/proofs/*` (private, GD re-encoded); `payment_proofs.file_path` | Manual payment verification | Owner and staff via authenticated stream endpoint | Forever | **Not deleted** (file and row remain after `DELETE /me`); files only unlinked on failed upload |
| 11 | Sender name, reference number | Proof upload form | `payment_proofs.sender_name`, `.reference_number`, `review_note`, `reviewed_by` | Verify payment | Owner; staff | Forever | **Not deleted** |
| 12 | Refresh-token metadata: IP (<=45), user agent (<=255), token hash | Auth endpoints | `refresh_tokens.ip`, `.user_agent`, `.token_hash`, `revoke_reason`, timestamps | Session security, rotation | Backend | No purge of expired/revoked rows | Tokens revoked on delete/logout-all; **rows (with IP/UA) remain** |
| 13 | Refresh token (client side) | Server sets HttpOnly cookie (web); body for non-cookie clients | Web: cookie; `localStorage wex_refresh_token_fallback` / `wex_refresh_token` when cookie unavailable; App: `flutter_secure_storage` | Stay signed in | Device owner | Until logout/expiry (30d default) | Logout clears; account delete revokes server side |
| 14 | OTP records: email, code hash, attempts, IP | `/auth/email/request` | `otp_codes.email/.code_hash/.ip` | Email login | Backend | No purge | **Not deleted** |
| 15 | OTP code in clear in email subject and body | Mail send | Mail provider/recipient inbox; with `MAIL_DRIVER=log` also `writable/logs/emails/` (plaintext) | Deliver code | Recipient; server operators | Log files: no rotation in code | n/a. Risk: plaintext codes in log mode |
| 16 | Email outbox (recipient, subject, template, payload JSON, status, error) | Order/notification emails | `email_outbox.*` | Async email | Backend | Forever | **Not deleted** (payload can hold order data) |
| 17 | Notifications (title/body mention order numbers) | Server events | `notifications.*` (user_id, order_id, read_at) | In-app centre | Owner | Forever; user can `DELETE /notifications/{id}` | **Not deleted by `DELETE /me`** |
| 18 | Push subscriptions: FCM token or Web Push endpoint + keys, device label, UA, locale, app version, topics | `POST /push/subscriptions` | `push_subscriptions.endpoint_or_token/.endpoint_hash/.keys_json/.device_label/.user_agent/.locale/.app_version/.topics_json`, failure stats | Push delivery | Owner (`GET /push/subscriptions`); backend | Until unsubscribe | Unsubscribe route deletes; **`DELETE /me` only sets `is_active=0`, token/keys/UA stay** |
| 19 | Notification preferences | Prefs endpoints | `notification_preferences.*` (order/payment updates, price_alerts, announcements, price_lock...) | Respect opt-ins | Owner | Forever | **Not deleted** |
| 20 | Push outbox payloads | Server | `push_outbox.payload_json/.subscription_id/.error` | Delivery queue | Backend | No purge | **Not deleted** |
| 21 | Audit log (staff actions): actor user_id, action, entity, details JSON, IP | Admin actions via `AdminAudit` | `audit_logs.*` | Accountability | Admin (`/admin/audit-logs`) | Forever | n/a (staff/admin data; not touched by delete) |
| 22 | Rate-limit keys (md5 of IP) | `ThrottleFilter` | CI4 cache (writable/cache) | Abuse protection | Backend | Cache TTL | Expires by TTL |
| 23 | Public ticker | `/recent-purchases` | derived from orders | Social proof | Public | 30-day window | Anonymised (product, thumbnail, time only; no PII) |
| 24 | Promotion views/clicks | `POST /promotions/{id}/events` | `promotions.views/.clicks` aggregates | Marketing stats | Admin | Forever | No personal data (counters only) |
| 25 | Web client local data | Browser | localStorage: `wex_user` (cached profile), cart, checkout draft (also sessionStorage `wex_checkout_draft`), `wex_saved_contact_phone`, recent searches, favorites (`wex_user_favorites_{id}` / guest), compare items, motion mode, push-prompt dismissal, admin UI prefs | UX | Device owner | Until cleared; no clear-on-logout verified | Not part of server deletion |
| 26 | App local data | Device | `flutter_secure_storage` (refresh token); `shared_preferences` (cart, push "asked" flag) | UX | Device owner | Until logout/uninstall | Token cleared on logout |

## 2. Third parties (what code really does)

| Party | What is sent | Where in code |
|---|---|---|
| Google Identity Services | Web loads `https://accounts.google.com/gsi/client` (user IP/browser to Google). App uses `google_sign_in` (scopes `email`, `profile`, `serverClientId`). API fetches Google public certs from `https://www.googleapis.com/oauth2/v3/certs` (no user data sent) to verify `id_token`. | `LoginPage.jsx`, `auth_controller.dart`, `GoogleAuthService.php` |
| Firebase Cloud Messaging (Google) | App: `firebase_core` + `firebase_messaging` register device (FCM token created by Google). API sends messages to `https://fcm.googleapis.com/v1/projects/{id}/messages:send` with token + notification title/body (may include order numbers), authenticated via Google OAuth service account (`oauth2.googleapis.com/token`). `google-services.json` in `android/app`. | `push_service.dart`, `FcmProvider.php` |
| Browser push services (Chrome/Firefox/Apple push endpoints) | Web Push payload encrypted to the subscription endpoint chosen by the browser | `WebPushProvider.php`, `sw.js`, `src/api/push.js` |
| Email transport | OTP and order emails via SMTP, local `sendmail` or PHP `mail()` per `MAIL_PROTOCOL`, or plaintext file in log mode. Recipient mail providers see email, subject (OTP code in subject), body. | `MailService.php` |
| Hosting / web server | Receives all API traffic (IP, UA); stores DB, uploads, logs. Concrete host not identifiable from code (project notes elsewhere mention shared hosting). | n/a |
| Fonts | `@fontsource/tajawal` is bundled npm package (self-hosted, no Google Fonts request found) | `package.json` |
| Analytics / crash / ads | **None found** in any repo (no gtag, Sentry, Crashlytics, Firebase Analytics, Hotjar, pixel). `firebase_core` is only the FCM prerequisite. | rg over index.html, src, pubspec, android |

## 3. Android permissions and SDKs (wex-app)

- Declared in `android/app/src/main/AndroidManifest.xml`: `android.permission.INTERNET`, `android.permission.POST_NOTIFICATIONS`. Debug/profile manifests add INTERNET only. `<queries>`: PROCESS_TEXT intent (Flutter default).
- Not declared: CAMERA, READ_MEDIA_*, READ/WRITE_EXTERNAL_STORAGE, location, contacts, phone state, advertising ID. `image_picker` is used with `ImageSource.gallery` only (system picker, no storage permission) and `flutter_image_compress` re-encodes before upload. Plugins may merge extra manifest entries at build time (not verified; no build run). No `allowBackup` flag set in manifest (Android default allows backup).
- Runtime ask: notification permission is requested lazily (first order or notification settings), per comments in `push_service.dart`.
- SDKs (pubspec): `flutter_riverpod`, `dio`, `go_router`, `flutter_secure_storage`, `shared_preferences`, `flutter_animate`, `cached_network_image` (disk cache of product images), `image_picker`, `flutter_image_compress`, `google_sign_in`, `firebase_core`, `firebase_messaging`, `flutter_local_notifications`, `url_launcher`, `intl`, `lucide_icons_flutter`, `path_drawing`, `collection`.
- Analytics/crash SDKs present: **none**.
- Web runtime deps: `react`, `react-dom`, `react-router-dom`, `lucide-react`, `@fontsource/tajawal`; service worker `sw.js` (Web Push; caches network responses with short fallback); PWA plugin.

## 4. Deletion gap summary (`DELETE /me`, web only)

Done: revoke all refresh tokens; deactivate push subscriptions; null phone/google_id/avatar; name -> "حساب محذوف"; email -> `deleted+{id}@deleted.invalid`; soft-delete user row (`deleted_at`).

NOT deleted or anonymised:
1. `orders.delivery_address`, `orders.delivery_phone`, `orders.customer_note`, order items/events (kept by user_id, rationale in code: accounting).
2. Payment proof image files in `writable/uploads/proofs/` and `payment_proofs` rows (sender name, reference number).
3. `push_subscriptions` rows: only deactivated, FCM token / endpoint / keys / UA / device label remain.
4. `notifications`, `notification_preferences`, `push_outbox` rows.
5. `refresh_tokens` rows (IP, user agent), `otp_codes` (email, IP), `email_outbox` (real email + payload), `audit_logs` entries.
6. `writable/logs/emails/` plaintext emails if `MAIL_DRIVER=log`.
7. Client-side: web localStorage/sessionStorage (cached `wex_user`, checkout draft, saved phone, favorites), app shared_preferences cart.
8. No in-app deletion entry point in the Flutter app (API route exists, app never calls it). No data export endpoint. No retention/purge cron for any table. No privacy-consent record stored.
9. Admin-side deactivation (`PATCH /admin/users/{id}/status`) does not erase anything.
