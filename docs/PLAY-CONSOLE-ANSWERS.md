# Play Console answers (draft, Phase 5)

Generated from `docs/DATA-MAP.md` and the real code. "Data-map rows" point to the numbered rows of section 1 of the data map. Play's questions and category names change; read each question in the console before pasting, and keep the answers equal to the policy pages stored in the database (read them at `/privacy`) and to the code. Items marked TODO-OWNER need the owner (see `docs/OWNER-INPUT.md`). No credentials are written in this repository.

## 1. Privacy policy and deletion URLs

| Console field | Value |
|---|---|
| Privacy policy URL | `https://wex-technology.com/privacy` (TODO-OWNER confirm the production domain; the server answers with static HTML of the page stored in the database, no JavaScript needed; Arabic by default, English with `?lang=en` when the admin wrote it) |
| Account deletion URL (Data safety, "Delete account URL") | `https://wex-technology.com/delete-account` (static page explaining how to delete the account and what happens to the data, with a link to the real form at `/delete-account/request`: email, then emailed code; works without the app) |
| Where the policy text lives | In the database (table `pages`), edited in the admin under Pages (`/admin/pages`). There is no policy text in the website code, the app code or in static JSON files. API: `GET /api/v1/pages/{slug}` |
| Terms URL (listing, optional) | `https://wex-technology.com/terms` |

After every edit of these pages in the admin, re-check that the Play URLs `/privacy`, `/delete-account` and `/terms` answer 200 with the full text in the raw HTML (`curl`, no JavaScript). The privacy, terms and delete-account pages are protected: the admin refuses to delete, deactivate or empty them. They are the owner's legal responsibility, and the privacy page must state what this document lists.

## 2. Data safety

Global answers
- Does the app collect or share any of the required user data types: Yes (collects).
- Is all of the user data collected by your app encrypted in transit: Yes. The app talks to the API over HTTPS only (default origin `https://wex-technology.com`, `lib/app/env.dart`), and the API sends HSTS in production.
- Do you provide a way for users to request that their data is deleted: Yes. Web URL above, and the account page on the website. In-app path: pending Phase 4B; do not tick "in-app deletion" until it ships.
- Data collected by SDKs: Google Sign-In and Firebase Cloud Messaging (Google) handle the sign-in token and the push token. No analytics, crash or ad SDK (verified; `src/__tests__/data-safety-guards.test.js` guards the web side and the app manifest, `pubspec.yaml` the app side).

"Shared" below follows Play's rule that passing data to a service provider that processes it on the developer's behalf (hosting, email delivery, push delivery, Google Sign-In verification) is not "sharing". The owner confirms this reading against the current Play help text before submitting; if Play treats any row as shared, change that row and the policy text together.

| Data type (Play category) | What exactly | Collected | Shared | Purpose | Optional | Encrypted in transit | Deletable | Data-map rows |
|---|---|---|---|---|---|---|---|---|
| Personal info: Name | Account name | Yes | No | Account management, App functionality | No (required for a new email signup; Google supplies it) | Yes | Yes | 1 |
| Personal info: Email address | Login email, order emails | Yes | No (Resend delivers mail for us) | Account management, App functionality | No (login identity) | Yes | Yes | 2 |
| Personal info: User IDs | Google account id, internal user id | Yes | No | Account management | No | Yes | Yes | 4, 6 |
| Personal info: Phone number | Required at checkout, optional in profile | Yes | No | App functionality (delivery and payment contact) | Required to place an order; the account works without it | Yes | Yes | 3 |
| Personal info: Address | Delivery address, only when delivery is chosen | Yes | No | App functionality (fulfilment) | Yes (pickup needs none) | Yes | Yes | 7 |
| Financial info: Purchase history | Orders, items, totals, coupon code | Yes | No | App functionality, Account management | No for ordering | Yes | Yes, anonymised and kept (see section 3) | 9, 10 |
| Photos and videos: Photos | Transfer receipt image the user picks from the gallery | Yes | No | App functionality (payment verification) | Yes (only to pay) | Yes | Yes | 11, 12 |
| App activity: Other actions | Wishlist, product alerts, notification preferences | Yes | No | App functionality, Personalization | Yes | Yes | Yes | 20, 22, 23 |
| Messages: Other in-app messages | Order note (max 500 characters) and in-app notifications text | Yes | No | App functionality | Yes | Yes | Yes | 8, 18 |
| Device or other IDs | FCM token / Web Push subscription, device label, app version, locale | Yes, only if the user allows notifications | No (Google FCM delivers) | App functionality (notifications) | Yes | Yes | Yes | 19, 21 |
| Security and logs (no Play category; disclose under the closest one when asked) | IP address and user agent of sessions and one-time codes | Yes | No | Fraud prevention, security, compliance | No | Yes | Yes (sessions 30 days after expiry; purge) | 13, 15 |

Not collected (answer No): precise or approximate location, contacts, calendar, SMS or call logs, audio, files and docs, health or fitness, web browsing history, in-app search history stored on the server, crash logs, diagnostics, advertising id, payment card data.

Check before submitting
- The merged release manifest (`build/app/intermediates/merged_manifests`) shows only INTERNET and POST_NOTIFICATIONS, and no `com.google.android.gms.permission.AD_ID` (Phase 5.2).
- The Data safety form and the stored privacy page (`/privacy`, edited in the admin) list the same data. Read the live page against `docs/DATA-MAP.md` before submitting; `docs/POLICY-EVIDENCE.md` no longer exists because the text is no longer generated from code.

## 3. Account deletion declaration

- Users can request deletion: Yes.
- Web link: `https://wex-technology.com/delete-account`.
- In-app path: pending Phase 4B (account screen, then delete account). Until then declare the web URL only and do not claim an in-app path.
- Steps on the web page: enter the account email, enter the 6-digit code sent to it, confirm. Signed-in users use account page, security tab.
- Timeline: deletion runs after a grace period (setting `account_deletion_grace_days`, code default 14; TODO-OWNER confirm the number, it must equal the policy). Signing in during the grace period cancels the request. If the user has a confirmed, ready-for-pickup or out-for-delivery order, deletion waits until it is completed or cancelled.
- Data deleted: name, email, phone, Google id, avatar link, order address/phone/notes/courier details, receipt images and details, notifications, push subscriptions and preferences, wishlist, alerts, sessions, one-time codes, queued emails, coupon redemption records, the user's identity in the staff activity log.
- Data kept: orders as anonymous records (order number, items, totals, status, dates, coupon code) for bookkeeping, and an empty account row while orders refer to it. After `order_retention_days` (code default 365, TODO-OWNER confirm) they keep totals only.

## 4. Content rating (IARC questionnaire)

Answer truthfully in the console; these are the code-based answers.
- Violence, blood, fear, sexual content, nudity, profanity, drugs, alcohol, tobacco, gambling: None. The app is a device store.
- User-generated content shared with other users: No. An order note is visible only to the shop team.
- Users can interact or exchange content with other users: No.
- Shares the user's location: No.
- Allows users to buy digital goods: No (physical goods paid by bank transfer outside the app).
- Contains unrestricted web access: No.
- Expected result: a low age rating; record the real result and the certificate in this file after submission. Category for the questionnaire: Shopping or the closest option offered.

## 5. Target audience and content

- Target age group: 18 and over only (the privacy policy says the service is not directed to under 18; TODO-OWNER confirm).
- Appeals to children: No. Do not join the Families programme.
- News app, government app, health app, COVID-19 app: No.

## 6. Ads declaration

- Contains ads: No. There is no ad network or ad SDK in the app (`pubspec.yaml`, `AndroidManifest.xml`), the store does not show third-party ads, and no advertising id is read.
- Reasoning to record: the only third-party SDKs are Google Sign-In, Firebase Messaging core and local notifications. TODO-OWNER confirm no ad or affiliate code is added outside these repositories, then answer No.
- Promotions inside the store (the shop's own offers and banners) are first-party content, not ads.

## 7. Financial features declaration

- The app sells physical goods. Payment is a manual bank transfer made outside the app to the shop's account; the user uploads a receipt image. The app has no in-app payment processing, wallet, card entry, loans, investment, crypto, insurance or banking features.
- Console answer: no financial features of the listed kinds (re-read the current list of financial feature types in the console). Play Billing is not used because only physical goods are sold.

## 8. App access (instructions for reviewers)

The app needs sign-in to place orders; browsing does not. Use the reviewer account:
- The account is disabled by default. Enable it only during review: admin, settings, reviewer account (store email, one fixed code of 10 to 64 characters; the code is shown once). Disable it after review (setting `reviewer_account`, `docs/STORE-FEATURES-API.md`).
- Sign-in steps to paste in the console: open the app, account, sign in with email; enter the reviewer email; enter the reviewer code instead of the emailed code. No email is sent for this account.
- Credentials: kept only in your password manager and in the Play Console "App access" form (TODO-OWNER, listed in `docs/OWNER-INPUT.md`). Never commit them.
- Limits of the account: customer role only, five wrong codes in 15 minutes lock it, every use is written to the audit log. Orders it places are real orders: cancel them after review.
- Tell reviewers that bank transfer cannot be completed in review; the order stays "في انتظار التحويل البنكي" and can be cancelled from its page.

## 9. Permissions explanation

Declared in `android/app/src/main/AndroidManifest.xml` (re-verified in Phase 5): 

| Permission | Why | Runtime prompt |
|---|---|---|
| `android.permission.INTERNET` | Load the catalog and send orders to the shop's API | No |
| `android.permission.POST_NOTIFICATIONS` | Show order status and product alert notifications; the app asks only when the user turns notifications on (first order or notification settings) | Yes (Android 13 and later) |

No camera, storage, media, location or contacts permissions. The receipt image is chosen with the system gallery picker. Phase 5.2 must confirm the merged manifest adds nothing else.

## 10. Testing tracks (internal, closed, production)

1. Internal testing: upload the signed AAB, add testers by email list, install from the Play link, run the smoke path in `docs/RELEASE-CHECKLIST.md`. No review wait for internal.
2. Closed testing: create a closed track, add testers, run it for the time and tester count that the console requires for this developer account. Do not rely on numbers written here: open Play Console, Testing requirements for the developer account type (personal or organisation, TODO-OWNER) and follow what it states now.
3. Production: only after the closed-test requirement is met in the console, the Data safety, content rating, ads, target audience, app access and deletion forms are complete, and the privacy and deletion URLs are live. Start with a staged rollout and watch crashes and reviews before widening.
4. Keep the previous AAB and the rollback plan from the release checklist ready before the production rollout.
