# Release checklist (Android, Play) - status at Phase 5 documentation

Status words: PASS (checked, evidence given), FAIL (known problem), PENDING (not done yet, owner phase named), OWNER (needs a business fact or an account only the owner has). Re-run every row on the release candidate; a row is PASS only with evidence from that build. Android items are PENDING Phase 5.1/5.2 (signing, target API, alignment are done there, not here).

## A. Android build (Phase 5.1 / 5.2)

| # | Check | How to verify | Status |
|---|---|---|---|
| A1 | Target API level meets the Play requirement. The brief asks for target API 36. Today `targetSdk = flutter.targetSdkVersion` in `android/app/build.gradle.kts` follows the Flutter SDK, so it must be pinned or the SDK upgraded | Read the console's "target API level" requirement page for the date of release; check `aapt dump badging app.aab` or Play pre-launch report | PASS in CI (targetSdk 36 in build.gradle.kts; re-check badging on the final AAB) |
| A2 | AAB is built in CI and signed with the upload key; Play app signing enabled | `jarsigner -verify -verbose app.aab`; console shows the upload certificate | PASS in CI (signed with upload key, fingerprint 97:E2:34:...:69:34 checked by tools/verify_signing.sh; no debug fallback). OWNER: enable Play App Signing in the console |
| A3 | 16 KB page alignment of native libraries | `zipalign -c -P 16 -v 4 app.apk` on the universal APK from the AAB, or the console warning; plugin versions must support it | PASS in CI (tools/check_16kb.py on the AAB and zipalign check on the APK) |
| A4 | Permissions: merged manifest has only INTERNET and POST_NOTIFICATIONS, no AD_ID | Inspect `build/app/intermediates/merged_manifests/release/AndroidManifest.xml` in CI. Source manifest verified at Phase 5 | PASS in CI (merged-manifest and APK permission allow-list: INTERNET, POST_NOTIFICATIONS only) |
| A5 | applicationId equals the Play app | `com.wextechnology.wex_app` in `android/app/build.gradle.kts` | OWNER confirm |
| A6 | Firebase `google-services.json` and Google Sign-In Android client carry the release SHA-1 and SHA-256 (upload and Play signing) | Firebase console, Google Cloud OAuth client | PENDING 5.1 (OWNER) |
| A7 | App in production points at the production API and origin | `API_BASE_URL`/`WEX_ORIGIN` dart-defines in the release job; default is `https://wex-technology.com` | PASS (production origin is the default in lib/app/env.dart) |
| A8 | Forced update gate and `latest_version` / `min_supported_version` set for this release | `GET /app-config`; admin settings | PENDING |
| A9 | `/app-config` returns `store_url` (not sent by the API yet) | `GET /app-config` | PASS in code (API 1.13). OWNER: set `store_url` after the listing exists |

## B. Policies and compliance

| # | Check | How to verify | Status |
|---|---|---|---|
| B1 | The 8 public pages (/privacy /terms /returns /delivery /contact /faq /delete-account /about) answer 200 with the full stored text in the raw HTML (static HTML from the server, no JavaScript), `?lang=en` where the admin wrote English; in the app shell the same paths work through client-side navigation | `curl -s https://<domain>/privacy` (and the other 7) shows the text; `src/app/router.jsx`; `src/__tests__/store-page.test.jsx` | PENDING live check after the upgrade request |
| B2 | Policies live in the database, not in code: no policy text in web or app source | `src/__tests__/store-page.test.jsx` ("no built-in policy text"); production ran the upgrade request once (`POST /api/v1/internal/upgrade`, migrates and seeds the 8 pages) | PASS in code; PENDING upgrade request on production |
| B3 | Privacy, terms and delete-account are active, complete (>= 300 characters) and the admin refuses to delete, deactivate or empty them; delete-account keeps `{{delete_account_form}}`; privacy keeps `{{contact_email}}` | Admin, Pages: the three show the `محمية` badge and an `فعّالة` status; `wex-api` PAGES-FORMAT.md | PASS in code (API + admin tests); OWNER re-reads the live text |
| B4 | The 13 policy values are filled (an empty value prints a dash in the page) | Admin, Settings, card `بيانات السياسات`; `GET /api/v1/policies/values` has no empty required value; read each page once in the browser | OWNER (open: see `docs/OWNER-INPUT.md`) |
| B5 | Policy URLs are public, not behind login, load in under a few seconds on mobile data, and the footer links to them | Open on a clean browser; footer has delivery, returns, privacy, terms, contact, delete account | PASS in code; verify live |
| B6 | App links the policies: the app's "privacy policy" and "terms" rows show the same stored text (the app reads `GET /pages/{slug}` or opens the web page) | `account_screen.dart`; `/app-config` policy_urls; `/privacy-policy` redirects to `/privacy` on the web | PASS (verify against the build) |
| B7 | Account deletion works on the web without the app | Staging: `/delete-account` (static page) links to `/delete-account/request`; email, code, confirm; `accounts:purge` run; check anonymisation | PASS in code (API tests); PENDING live run |
| B8 | Account deletion works in the app | App account screen, delete account, same API; the stored delete-account page describes it | PASS in code (DeleteAccountScreen). PENDING live run |
| B9 | Cancel deletion by signing in | Sign in during the grace period | PASS in code (API); PENDING live run |
| B10 | Data export works | Account, security, download my data | PASS in code; PENDING live run |
| B11 | Data safety answers match the code | `docs/PLAY-CONSOLE-ANSWERS.md` against `docs/DATA-MAP.md`; no analytics SDK (`src/__tests__/data-safety-guards.test.js`) | PASS (re-check if any SDK or field is added) |
| B12 | Retention values: grace days and retention days in the policy values equal the real settings | They are the same value: editing either in the admin settings updates both (server sync); the card `بيانات السياسات` and the card `الاحتفاظ بالبيانات` show the same numbers | PASS in code (API test PolicyValuesTest); OWNER confirms the numbers |
| B13 | Content rating, target audience 18+, ads, financial features, app access, deletion forms completed | `docs/PLAY-CONSOLE-ANSWERS.md` sections 3 to 8 | PENDING (OWNER, console) |
| B14 | Reviewer account created, tested once, then disabled; credentials only in the Play form | Admin settings, reviewer account | OWNER |

## C. Listing assets

| # | Check | Status |
|---|---|---|
| C1 | Icon 512 x 512 from `wex-app/assets/brand/play-store-512.png` | PASS (exists; compare to app icon) |
| C2 | Feature graphic 1024 x 500: run `python3 scripts/make_feature_graphic.py` (add `--tagline` only with approved text) | PASS (docs/play/feature-graphic-1024x500.png generated, no tagline) |
| C3 | 8 screenshots 1080 x 1920 per the plan in `docs/PLAY-LISTING.md` | PENDING 5.1 build |
| C4 | Short and full descriptions pasted in Arabic and English, URLs substituted, feature claims re-checked against the release build | PENDING |
| C5 | Contact email, website, phone in the console | OWNER |

## D. Smoke path on the release candidate (internal track)

1. Install from the internal track link on a clean Android 13+ device. Start offline once: the error screen is clear and retry works.
2. Browse home, store, filters, search, product page, compare, wishlist (signed out and signed in).
3. Sign in with an emailed code (a real inbox) and with Google; sign out; sign in with the reviewer account.
4. Add to cart, checkout in three steps with pickup, then with delivery and a zone; apply a coupon.
5. Place the order: price lock shown, transfer accounts shown, upload a receipt from the gallery, status becomes "قيد المراجعة".
6. In admin approve the receipt; the app shows the new status and a notification arrives (allow notifications when asked).
7. Notification preferences toggle; account edit name and phone.
8. Request account deletion on a throw-away account (web page and app), see the grace date, cancel by signing in, request again and run `accounts:purge` on staging.
9. Rotate to landscape, system font size 200 percent and dark mode: no clipped text.
10. Force-stop and relaunch: session persists; sign out clears it.

Pass: every step works with no crash and no raw error text. Record the build number and the date here: ______.

## E. Version and changelog

- Version source: `pubspec.yaml` (`version: 1.3.0+11` for this release candidate). Pick the release version and bump the build number; the same number goes in the AAB, `latest_version` in the API settings and the release notes.
- Release notes (Arabic, draft; delete any line that is not in the release build):

```
- تصفّح الأجهزة مع فلاتر بحسب المواصفات وبحث يفهم الكتابة العربية.
- قارن بين الأجهزة واحفظ ما يعجبك في المفضلة.
- كوبونات الخصم تظهر في ملخص الطلب قبل التأكيد.
- متابعة أوضح لحالة الطلب وإشعارات حسب تفضيلاتك.
- يمكنك حذف حسابك من صفحة حذف الحساب في موقعنا.
```

English draft for the en-US listing: "Filter devices by specifications and search in Arabic. Compare devices and save favourites. Coupons appear in the order summary before you confirm. Clearer order status and notifications by your preferences. Delete your account from the Delete account page on our website."

Release notes limit: check the console field limit when pasting. The lines above must stay true: re-check each against the build.

## F. Rollback plan

1. Before rollout keep: the previous signed AAB and its version code, the previous web build and database backup, and the list of settings changed for this release.
2. App: Play cannot return users to an older version code. Stop the staged rollout (halt rollout in the console), then publish a fixed build with a higher version code. If the bug is dangerous, set `min_supported_version` to the fixed build only after it is live, or turn on maintenance mode (`maintenance_enabled`, `maintenance_message_ar`) to protect users while fixing.
3. API: migrations are additive with `down()`; to roll back, deploy the previous release and run `php spark migrate:rollback` only for the migrations added by this release. Prod needs `php spark migrate --all` before the new app version goes live, and `php spark audit:redact` once after the 1.12 release.
4. Web: redeploy the previous build; service worker caches are versioned per build and clean up on activate.
5. Policies: a wrong policy text is fixed in the admin (Pages); every edit keeps the previous version (last 10, `السجل`) and one click restores it. No deploy and no app update is needed. After a fix, re-check the Play URLs `/privacy`, `/delete-account` and `/terms`.
6. Decide in advance who can halt a rollout and who talks to testers.

## G. Commands that gate this document (web repo)

```
node node_modules/vitest/vitest.mjs run src/__tests__/store-page.test.jsx src/__tests__/admin-pages-editor.test.jsx src/__tests__/policy-values-card.test.jsx src/__tests__/data-safety-guards.test.js
node scripts/check-claims.mjs
node scripts/check-copy.mjs
rg -n 'content/policies|POLICY_META|normalizePolicy' src    # must print nothing: no built-in policy text
```
