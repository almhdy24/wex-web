# Owner input needed

Placeholders for business facts. UI that depends on these stays hidden behind a settings flag until filled.

- [ ] Legal entity name, address, contact email, phone (policies)
- [ ] Return/refund window (days)
- [ ] Data retention for anonymized order records (days). Setting `order_retention_days`, code default 365 is a PLACEHOLDER (30-3650 allowed); after it, anonymised orders keep totals only. Confirm the legal minimum
- [ ] Account deletion grace period. Setting `account_deletion_grace_days`, default 14 (1-90 allowed); confirm
- [ ] Bank account details, delivery areas and fees, store hours, WhatsApp number
- [ ] Reviewer account credentials for Play review (enable only during review)
- [ ] Hosting email quota: assumed HelioHost Tommy 50/day, 10/hour (forum-sourced, unverified). Confirm in your HelioHost dashboard or request a raise on HelioNet Escalated Requests; then set email_daily_limit/email_hourly_limit.
- [ ] Hosting cron: confirm how many cron jobs you can run; the API has an external-pinger endpoint /internal/cron as fallback.
- [ ] Hosting storage: ~1000 MB assumed; media library will show a usage meter.
- [ ] Resend: create account, verify your sending domain, create API key; put RESEND_API_KEY, MAIL_FROM (address on the verified domain) in production .env.
- [ ] Create the mailbox or alias unsubscribe@<your domain> (the email footer tells customers to write there).

## Phase 5: policies, Play listing, release (added 2026-11-30)

How to answer: policy text and the 13 policy values now live in the database and are edited by the owner in the admin: pages under Pages (`/admin/pages`), values under Settings, card `بيانات السياسات`. Nothing is written into the code. A value that is empty prints a dash in the page. Before the first publish the owner reads each page and fills the values below. On production the upgrade request (`POST /api/v1/internal/upgrade` with the cron token) must run once: it migrates and seeds the 8 pages. After editing, re-check the Play URLs `/privacy`, `/delete-account` and `/terms`.

- [ ] OWNER before each Play submission: open Admin, Pages, read privacy, terms and delete-account in full (they are your legal responsibility and must stay active and complete), then open `/privacy`, `/delete-account` and `/terms` on the live domain and check they answer 200 with the text.

Policy values (key in backticks = `policy_values` key in the admin settings card; the token `{{key}}` prints it in a page):
- [ ] TODO-OWNER `legal_entity`: legal name of the entity that runs the shop (privacy, terms, contact)
- [ ] TODO-OWNER `contact_email`: public contact and privacy email address (privacy, delete-account, contact). Also needed for the Play Console contact field
- [ ] TODO-OWNER `effective_date`: date the policies take effect (ISO, for example 2026-12-15). Set it when you publish
- [ ] TODO-OWNER `grace_days`: confirm the account deletion grace period in days. Code default is 14 (setting `account_deletion_grace_days`, 1 to 90); the policy must show the same number as the setting
- [ ] TODO-OWNER `retention_days`: confirm the days after which anonymised orders keep totals only. Code default is 365 (setting `order_retention_days`, 30 to 3650), a placeholder until you confirm the legal minimum; keep the setting and this value equal
- [ ] TODO-OWNER `hosting_country`: country where the HelioHost server for this account is located (privacy, sharing)
- [ ] TODO-OWNER `return_window`: do returns exist? Days, accepted cases (returns)
- [ ] TODO-OWNER `refund_method`: how a refund is paid and who bears the cost (returns)
- [ ] TODO-OWNER `delivery_time`: delivery time for each area (delivery)
- [ ] TODO-OWNER `failed_delivery`: what happens when the customer cannot be reached (delivery)
- [ ] TODO-OWNER `governing_law`: governing law and where disputes are heard (terms)
- [ ] TODO-OWNER `liability`: limits of liability wording, ideally from a lawyer (terms)
- [ ] TODO-OWNER `suspension_terms`: when the shop may deactivate an account (terms)
- [ ] Shop address, phone, WhatsApp and working hours are read live from the shop settings (admin, settings). Fill them there; the policy pages show them
- [ ] Confirm the statement that the service is not directed to under 18 (privacy, children). It is a policy position, not a code fact
- [ ] Per-product after-sales support (`warranty_days`): the policies say it appears on the product page only when set. Decide the final wording for the field label

Play Console and release (never written in the repo):
- [ ] TODO-OWNER Play developer account type (personal or organisation) and its testing requirement: check the Play Console page "Testing requirements" for the account
- [ ] TODO-OWNER app package name: the code says `com.wextechnology.wex_app` (android/app/build.gradle.kts); confirm it is the one registered in Play Console
- [ ] TODO-OWNER upload key and Play app signing: SHA-1/SHA-256 fingerprints for the Google Sign-In Android client and Firebase (after Phase 5.1/5.2)
- [ ] TODO-OWNER production domain: the app code defaults to https://wex-technology.com (lib/app/env.dart). Confirm it; the Play privacy policy URL and the account deletion URL are built from it
- [ ] TODO-OWNER reviewer account credentials for Play review: create them in admin, settings, reviewer account (the code is shown once), store the credentials in your password manager and paste them into Play Console, App access. Keep the reviewer account disabled except during review
- [ ] TODO-OWNER support email shown on the Play listing and the developer website, if any
- [ ] TODO-OWNER confirm there are no ad networks and no affiliate or tracking SDKs added outside the repos (ads declaration says none)
- [ ] TODO-OWNER confirm the in-app deletion screen shipped in the app (Phase 4B), then make sure the stored delete-account page describes it (admin, Pages)
- [ ] API defaults to review: wex-api `SettingService` returns default texts for `policy_return`, `delivery_notes`, `policy_pickup` when unset. The web policy pages do not use them; if the app or any page shows those defaults, they are unconfirmed text
- [ ] Android App Links: give the SHA-256 signing-certificate fingerprint(s) of the app (Play Console, App integrity, App signing key; plus the CI keystore if APKs are installed outside Play). The web team then publishes `/.well-known/assetlinks.json` (template and rules in `wex-app/docs/APP-LINKS.md`, placeholder `<SIGNING_CERT_SHA256_PLACEHOLDER>`). Until then product and order links open in the browser.
- [ ] Store link for the in-app rating prompt: send `store_url` through `/app-config` (or give the Play Store URL for the `STORE_URL` build define). Without it the app never shows the rating prompt (no `in_app_review` package is installed).
- [x] Android UPLOAD keystore created 2026-11-30 on the owner's phone: ~/.wex-secrets/wex-upload.jks (alias wex-upload, PKCS12, RSA 4096, valid until 2054-04-17, DN: CN=Elmahd Abdallh, O=BRAND ELMAHDI DEV, C=SD). Password in ~/.wex-secrets/keystore-password.txt (same value for store and key). BACK THESE UP somewhere private (not in any repo, not in chat). Losing them is recoverable only through Play Console upload-key reset.
  Upload key SHA-256 (public): 97:E2:34:69:7D:D9:41:CA:86:ED:A8:96:FD:03:D8:A4:2B:C1:B2:88:84:ED:E4:71:BC:66:0F:F1:00:B8:69:34
  GitHub Actions secrets: SET on almhdy24/wex-app on 2026-11-30 (ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD). Original list: wex-app repo (values from ~/.wex-secrets): ANDROID_KEYSTORE_BASE64 (file wex-upload.jks.base64), ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS=wex-upload, ANDROID_KEY_PASSWORD (same as store password).
- [ ] assetlinks.json (App Links) needs the APP SIGNING key SHA-256 shown in Play Console > App integrity after you enable Play App Signing (NOT the upload key above). Add it to the web /.well-known/assetlinks.json.

## Round C: please confirm (nothing is invented; each has a hidden-by-default flag or a safe default)
- [ ] Condition grade explainers (shown on the product page): ممتازة = "بدون خدوش ظاهرة"; جيدة جدًا = "خدوش خفيفة لا تؤثر على الاستخدام"; جيدة = "آثار استخدام واضحة، والتفاصيل في ملاحظات الحالة".
- [ ] The sale note text: "تُباع الأجهزة بالحالة الموضحة في هذه الصفحة. لا يوجد ضمان إلا إذا ذُكر في بيانات الجهاز."
- [ ] Shop address (short form for the trust strip and pickup section), opening hours, WhatsApp number (Settings).
- [ ] price_rounding_step (default 5000 ج.س) and price_lock_hours.
- [ ] Trust points (3 defaults: السعر بالجنيه / الدفع بالتحويل / الاستلام والتوصيل). Edit in Admin > Settings if the wording should change.
- [ ] Bank and wallet names for transfers (Bankak, Fawry, OCash): enter only in Admin payment accounts.
- [ ] Per-device fields to fill when relevant: warranty_days, condition notes, included items.
- [ ] Production steps: run migrations 2026-12-10-000001/2, then `php spark prices:recompute --all` (or let the cron task do it).

## Owner answers applied (2026-12-01)
- Applied as the seeded defaults of the policy values (admin settings, `بيانات السياسات`): legal_entity (ويكس تكنولوجي), contact_email (support@wex-technology.com), grace_days 14, retention_days 1825, governing_law, liability, suspension_terms, return_window, refund_method. Arabic is the owner's text; the English page uses a plain translation of each (review it).
- Settings equal the policy: `account_deletion_grace_days` 14 and `order_retention_days` 1825 (migration `2026-12-11-000001`, code defaults, test `PolicyValuesTest`). Retention 1825 days stays "to confirm with the shop accountant".
- Mail aliases: `support@wex-technology.com` (customer contact, shown in the policy pages) and `unsubscribe@wex-technology.com` (footer of notification emails; create the mailbox or alias at the mail host).
- Under-18 statement confirmed (privacy, children). `price_rounding_step` 5000 and `price_lock_hours` 4 confirmed.
- Return policy: no returns after receipt; the customer inspects on receipt; a clear technical defect not stated on the device page means an immediate full refund by transfer to the paying account. Same wording in web, admin, app, API defaults and the Play listing.
- `flags.appDeletion` stays false until the in-app deletion screen is verified on a device.
- STILL OPEN: effective_date, hosting_country, delivery_time, failed_delivery, shop address/phone/WhatsApp, bank accounts, condition explainers, sale note.
- Store address: the mall is **مول أمدرمان** (owner, 2026-12-01). Enter the full address in Admin > Settings (shop address).
