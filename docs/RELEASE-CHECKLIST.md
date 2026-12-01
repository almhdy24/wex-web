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
| B1 | Routes /privacy /terms /returns /delivery /contact /faq /delete-account exist, Arabic default, `?lang=en` works, visible toggle | `src/app/router.jsx`; `src/__tests__/policies.test.jsx` (language, anchors, ltr); CI screenshots | PASS in code and tests; UI proof in CI |
| B2 | One content source; static export is current | `node scripts/build_policies.mjs --check`, then `git diff --exit-code public/policies docs/POLICY-EVIDENCE.md` after a build | PASS (version 2026-11-30.1) |
| B3 | Every policy sentence has code evidence; evidence needles still found | `docs/POLICY-EVIDENCE.md`; `policies.test.jsx` ("evidence") | PASS |
| B4 | No owner placeholder is left in the published text | `rg '"complete": false' public/policies/` must print nothing (it prints one hit per page that still has an open placeholder or no effective date) | FAIL until OWNER fills `values.json` (12 open: legal_entity, contact_email, hosting_country, grace_days, retention_days, return_window, refund_method, delivery_time, failed_delivery, governing_law, liability, suspension_terms; and `effective_date`) |
| B5 | Policy URLs are public, not behind login, load in under a few seconds on mobile data, and the footer links to them | Open on a clean browser; footer has delivery, returns, privacy, terms, contact, delete account | PASS in code; verify live |
| B6 | App links the policies: the app's "privacy policy" and "terms" rows must show the same text. Today `account_screen.dart` opens `/pages/privacy` (an API content page) | Change it to open the web page (`/privacy?lang=ar`) with `url_launcher` or render `public/policies/privacy.json` | PASS (the app reads policy_urls from /app-config; /privacy-policy redirects to /privacy on the web) |
| B7 | Account deletion works on the web without the app | Staging: `/delete-account`, email, code, confirm; `accounts:purge` run; check anonymisation | PASS in code (API tests); PENDING live run |
| B8 | Account deletion works in the app | App account screen, delete account, same API; then set `flags.appDeletion` true and rebuild policies | PASS in code (DeleteAccountScreen; policies flag appDeletion=true, policy test enforces the evidence). PENDING live run |
| B9 | Cancel deletion by signing in | Sign in during the grace period | PASS in code (API); PENDING live run |
| B10 | Data export works | Account, security, download my data | PASS in code; PENDING live run |
| B11 | Data safety answers match the code | `docs/PLAY-CONSOLE-ANSWERS.md` against `docs/DATA-MAP.md`; no analytics SDK (`policies.test.jsx`) | PASS (re-check if any SDK or field is added) |
| B12 | Retention values: grace days and retention days in settings equal the policy text | Admin settings vs `values.json` | OWNER |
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
5. Policies: a wrong policy text is fixed by editing the JSON, running `node scripts/build_policies.mjs`, and redeploying; no app update is needed because the app opens the web page.
6. Decide in advance who can halt a rollout and who talks to testers.

## G. Commands that gate this document (web repo)

```
node scripts/build_policies.mjs --check
node node_modules/vitest/vitest.mjs run src/__tests__/policies.test.jsx
node scripts/check-claims.mjs
node scripts/check-copy.mjs
rg '"complete": false' public/policies/    # must print nothing before release
```
