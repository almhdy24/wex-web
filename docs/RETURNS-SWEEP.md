# Returns sweep (Round C, owner policy: no returns after receipt)

> Round D note: this file is a historical record of the Round C sweep. The files it cites under `src/content/policies/` and `public/policies/` were removed when the policy text moved into the database (edited in the admin Pages). The returns lint (`tools/lint_returns.py`) now guards strings, docs and the Play files, and the API refuses a page text that contradicts the return policy.


Policy (owner, final): the shop has NO returns after receipt. The customer inspects the device at pickup or delivery. A clear technical defect not stated on the device page gets a full immediate refund by transfer to the paying account; in every other case there is no return and no refund. Shared text: `product.returnNote` in `docs/copy/strings.ar.json`; long form: `return_window` and `refund_method` in `src/content/policies/values.json` (bilingual).

## Command

`rg -n -i "إرجاع|استرجاع|استرداد|ارجاع|refund|return" src docs/copy public/policies`

Raw match count (the word `return` also matches every JavaScript `return` statement): BEFORE (git HEAD, before this task) 2632 lines, AFTER about 2680 lines. The raw `return` keyword hits are code, so the lists below keep only the lines that are copy or are about returns/refunds (JS `return` statements and `Returns ...` code comments removed). Tests under src/__tests__ are left out of the lists. BEFORE 56 relevant lines, AFTER 65 relevant lines.

## Before / after per surface

| Surface | Before | After |
|---|---|---|
| admin | 9 | 10 |
| generated strings | 0 | 1 |
| other src | 1 | 1 |
| policy source JSON (returns, faq, terms, values, meta, evidence) | 20 | 32 |
| shared strings (docs/copy) | 0 | 1 |
| static policy JSON (public/policies) | 23 | 17 |
| storefront pages and footer | 3 | 3 |

What changed per surface:

- `/returns` (src/content/policies/returns.json): section `after-payment` with two owner-placeholder lines replaced by `at-receipt` stating the policy through `{{return_window}}` and `{{refund_method}}`. No day window, no restocking.
- `/faq`: the returns question answers with `{{return_window}}. {{refund_method}}.`
- Product page and checkout review step: `product.returnNote` under `product.saleNote` / under the review list. Footer link `المرتجعات` points to `/returns` (no promise text).
- Home, footer and product page order steps: `product.howto.4` now says to inspect the device at receipt (one string, three places).
- Admin settings: label and placeholder of `returns_note` (`policy_return`) are free text, no day count; the placeholder repeats the policy.
- `/terms`, `/privacy`, `/delivery`, `/about`, `/contact`, home, cart, order pages, `index.html`, manifests, `public/*.html`, sitemap/robots: no return, refund or window wording found (rg and lint_returns scan all of them).
- JSON-LD / SEO: `rg 'returnPolicy|MerchantReturn|hasMerchantReturnPolicy' src index.html public` finds nothing; src/utils/seo.js only injects what pages pass, no return markup exists.
- No field in web or admin asks for a return window in days (`rg return_window|returns_note|policy_return src` shows only the free-text note).
- Owner values already applied earlier (legal entity, grace 14, retention 1825, governing law, liability, suspension, contact email) live only in `values.json` tokens; `rg` for hardcoded emails/old entity names outside the policy JSON found none (brand name `ويكس تكنولوجي` in UI chrome is the same entity).

## Generated files

`src/strings.g.js` and `docs/copy/plural_table.json` were produced only by `python3 tools/gen_strings.py` (`python3 tools/gen_strings.py --check` prints `ok`). `public/policies/*.json` and `docs/POLICY-EVIDENCE.md` were produced by `node scripts/build_policies.mjs`. App/API string tables are NOT written (the generator writes them only with explicit `--app/--api` paths): the app agent must run `python3 tools/gen_strings.py --app <wex-app>/lib/l10n/strings.g.dart` (and the api path) to pick up `product.returnNote` and the new `product.howto.4`.

## Lint proof (tools/lint_returns.py, step `copy-returns`, also in `npm run check:all`)

Planted contradiction in `src/content/policies/terms.json` title (`يمكن الإرجاع خلال 7 أيام مع رسوم إعادة التخزين`):

```
FAIL [returns-period] return/refund period in days/hours is not part of the policy (no returns after receipt) -> lib/zz_plant.dart:1: يمكنك إرجاع الجهاز خلال 7 أيام من الاستلام.
lint_copy: 1 fail, 0 warn
exit=1
```

Plant removed (`git diff` on terms.json is empty), re-run: `lint_returns: 0 fail, 0 warn`, exit 0. The vitest file `src/__tests__/returns-lint.test.js` repeats this on a temp copy and on 10 injected sentences; `tools/meta_verify_all.py` has 2 more injected cases (day window in strings.ar.json, accepted-after-receipt + restocking in faq.json).

Scope of the lint: web src, public (policies, html, manifests), index.html, docs/copy, docs/PLAY-LISTING.md, docs/PLAY-CONSOLE-ANSWERS.md, docs/play, and when the sibling repos exist: wex-api `app/` (templates, language, settings defaults) and wex-app `lib/`. Code comments and questions are not copy and are skipped; negated clauses (`لا إرجاع`, `not accepted`) pass.

## STILL NEEDS OWNER (placeholders left as they are, nothing invented)

- effective_date
- hosting_country
- delivery_time
- failed_delivery
- shop address, phone and WhatsApp (shop settings)
- bank accounts (Admin payment accounts)
- condition explainers and the sale note wording per device
- English translations of the owner Arabic texts in values.json (review)

## BEFORE (relevant lines, git HEAD)

```
public/policies/faq.json:151:        "en": "Orders and returns"
public/policies/faq.json:168:            "en": "What is the returns policy?"
public/policies/faq.json:172:            "en": "See the Returns and Refunds page."
public/policies/terms.json:136:            "en": "The shop team reviews the transfer receipt. If it is accepted the order becomes \"Confirmed\". If it is rejected while the price is still locked, the order returns to \"Awaiting ba
public/policies/index.json:26:      "slug": "returns",
public/policies/index.json:27:      "path": "/returns",
public/policies/index.json:28:      "file": "returns.json",
public/policies/index.json:31:        "en": "Returns and Refunds"
public/policies/index.json:80:    "return_window",
public/policies/index.json:81:    "refund_method",
public/policies/returns.json:11:  "url": "/returns",
public/policies/returns.json:19:  "slug": "returns",
public/policies/returns.json:20:  "path": "/returns",
public/policies/returns.json:23:    "en": "Returns and Refunds"
public/policies/returns.json:64:            "en": "The website and the app have no step for sending a device back or for a refund, and there is no order status for it. After payment or after receiving, contact the shop about your 
public/policies/returns.json:70:            "ar": "مدة المرتجعات والحالات المقبولة: {{return_window}}.",
public/policies/returns.json:71:            "en": "Return window and accepted cases: {{return_window}}."
public/policies/returns.json:77:            "ar": "طريقة رد المبلغ ومن يتحمل التكلفة: {{refund_method}}.",
public/policies/returns.json:78:            "en": "Refund method and who bears the cost: {{refund_method}}."
public/policies/returns.json:114:      "key": "return_window",
public/policies/returns.json:117:        "en": "return window and accepted cases"
public/policies/returns.json:121:      "key": "refund_method",
public/policies/returns.json:124:        "en": "refund method and who pays costs"
src/app/router.jsx:153:      { path: 'returns', element: <Suspense fallback={<PageFallback />}><PolicyPage slug="returns" /></Suspense> },
src/pages/store/PolicyPage.jsx:30: * Policy pages (/privacy /terms /returns /delivery /contact) from src/content/policies, Arabic by default,
src/pages/store/PolicyPage.jsx:32: * @param {{slug: 'privacy'|'terms'|'returns'|'delivery'|'contact'}} props
src/features/settings/formDefaults.js:8:  'policy_return', 'inspection_note', 'returns_note', 'extra_delivery_note', 'bank_name', 'bank_account_name', 'bank_account_number',
src/features/settings/formDefaults.js:37:    next.returns_note = data.returns_note ?? data.policy_return ?? prev.returns_note;
src/content/policies/values.json:9:  "return_window": null,
src/content/policies/values.json:10:  "refund_method": null,
src/content/policies/evidence.json:531:  "note": "The only order statuses and transitions; none for return or refund",
src/content/policies/terms.json:142:      "en": "The shop team reviews the transfer receipt. If it is accepted the order becomes \"Confirmed\". If it is rejected while the price is still locked, the order returns to \"Awaiting ban
src/content/admin.ar.js:493:      refund: 'سياسة الاستلام والتسليم',
src/content/policies/returns.json:2: "slug": "returns",
src/content/policies/returns.json:3: "path": "/returns",
src/content/policies/returns.json:6:  "en": "Returns and Refunds"
src/content/policies/returns.json:51:      "en": "The website and the app have no step for sending a device back or for a refund, and there is no order status for it. After payment or after receiving, contact the shop about your o
src/content/policies/returns.json:60:      "ar": "مدة المرتجعات والحالات المقبولة: {{return_window}}.",
src/content/policies/returns.json:61:      "en": "Return window and accepted cases: {{return_window}}."
src/content/policies/returns.json:66:      "ar": "طريقة رد المبلغ ومن يتحمل التكلفة: {{refund_method}}.",
src/content/policies/returns.json:67:      "en": "Refund method and who bears the cost: {{refund_method}}."
src/components/store/StoreFooter.jsx:72:              <li><Link to="/returns" className={styles.footerLink}>المرتجعات</Link></li>
src/content/policies/meta.json:20:    "return_window":     { "kind": "owner", "label": { "ar": "مدة المرتجعات والحالات المقبولة", "en": "return window and accepted cases" } },
src/content/policies/meta.json:21:    "refund_method":     { "kind": "owner", "label": { "ar": "طريقة رد المبلغ ومن يتحمل التكلفة", "en": "refund method and who pays costs" } },
src/content/policies/index.js:15:import returns from './returns.json';
src/content/policies/index.js:25:const RAW = [privacy, terms, returns, delivery, contact, deleteAccount, faq];
src/content/policies/index.js:35:  { to: '/returns', label: 'المرتجعات', labelEn: 'Returns' },
src/content/policies/faq.json:156:    "en": "Orders and returns"
src/content/policies/faq.json:175:      "en": "What is the returns policy?"
src/content/policies/faq.json:179:      "en": "See the Returns and Refunds page."
src/pages/admin/AdminSettingsPage.jsx:120:        policy_return: formData.returns_note || formData.policy_return || '',
src/pages/admin/AdminSettingsPage.jsx:122:        returns_note: formData.returns_note || '',
src/pages/admin/AdminSettingsPage.jsx:506:              <label className={styles.fieldLabel} htmlFor="returns_note">
src/pages/admin/AdminSettingsPage.jsx:510:                id="returns_note"
src/pages/admin/AdminSettingsPage.jsx:511:                name="returns_note"
src/pages/admin/AdminSettingsPage.jsx:514:                value={formData.returns_note || ''}
```

## AFTER (relevant lines)

```
public/policies/index.json:26:      "slug": "returns",
public/policies/index.json:27:      "path": "/returns",
public/policies/index.json:28:      "file": "returns.json",
public/policies/index.json:31:        "en": "Returns and Refunds"
public/policies/returns.json:11:  "url": "/returns",
public/policies/returns.json:19:  "slug": "returns",
public/policies/returns.json:20:  "path": "/returns",
public/policies/returns.json:23:    "en": "Returns and Refunds"
public/policies/returns.json:63:            "ar": "لا يوجد إرجاع بعد الاستلام. يعاين العميل الجهاز عند الاستلام، فإذا ظهر فيه عيب تقني واضح يمنع الاستخدام العادي ولم يُذكر في صفحة الجهاز، يُرد إليه المبلغ المدفوع فورًا. وفي غير هذ
public/policies/returns.json:64:            "en": "There are no returns after receipt. The customer inspects the device on receipt. If it has a clear technical defect that prevents normal use and was not stated on the device page,
public/policies/returns.json:71:            "en": "The full amount paid is refunded by transfer to the account the customer paid from."
public/policies/returns.json:78:            "en": "The website and the app have no step for sending a device back or for a refund, and there is no order status for it. If the defect shows at receipt, tell the shop right away."
public/policies/faq.json:151:        "en": "Orders and returns"
public/policies/faq.json:167:            "ar": "هل يمكن إرجاع الجهاز بعد الاستلام؟",
public/policies/faq.json:171:            "ar": "لا يوجد إرجاع بعد الاستلام. يعاين العميل الجهاز عند الاستلام، فإذا ظهر فيه عيب تقني واضح يمنع الاستخدام العادي ولم يُذكر في صفحة الجهاز، يُرد إليه المبلغ المدفوع فورًا. وفي غير هذه ا
public/policies/faq.json:172:            "en": "There are no returns after receipt. The customer inspects the device on receipt. If it has a clear technical defect that prevents normal use and was not stated on the device page, th
public/policies/terms.json:136:            "en": "The shop team reviews the transfer receipt. If it is accepted the order becomes \"Confirmed\". If it is rejected while the price is still locked, the order returns to \"Awaiting ba
docs/copy/strings.ar.json:27:  "product.returnNote": "عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ فورًا، ولا إرجاع بعد الاستلام.",
src/strings.g.js:28:  "product.returnNote": "عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ فورًا، ولا إرجاع بعد الاستلام.",
src/features/settings/formDefaults.js:8:  'policy_return', 'inspection_note', 'returns_note', 'extra_delivery_note', 'bank_name', 'bank_account_name', 'bank_account_number',
src/features/settings/formDefaults.js:37:    next.returns_note = data.returns_note ?? data.policy_return ?? prev.returns_note;
src/content/policies/meta.json:20:    "return_window":     { "kind": "owner", "label": { "ar": "مدة المرتجعات والحالات المقبولة", "en": "return window and accepted cases" } },
src/content/policies/meta.json:21:    "refund_method":     { "kind": "owner", "label": { "ar": "طريقة رد المبلغ ومن يتحمل التكلفة", "en": "refund method and who pays costs" } },
src/app/router.jsx:153:      { path: 'returns', element: <Suspense fallback={<PageFallback />}><PolicyPage slug="returns" /></Suspense> },
src/content/policies/index.js:15:import returns from './returns.json';
src/content/policies/index.js:25:const RAW = [privacy, terms, returns, delivery, contact, deleteAccount, faq];
src/content/policies/index.js:35:  { to: '/returns', label: 'المرتجعات', labelEn: 'Returns' },
src/content/policies/evidence.json:108: "decision_no_returns": {
src/content/policies/evidence.json:110:  "note": "Owner decision (final): no returns after receipt; the customer inspects the device at pickup or delivery; a clear technical defect not stated on the device page gets a full immedia
src/content/policies/evidence.json:113: "decision_refund_method": {
src/content/policies/evidence.json:115:  "note": "Owner decision (final): the refund is the full amount paid, by transfer to the paying account. Not a code fact.",
src/content/policies/evidence.json:553:  "note": "The only order statuses and transitions; none for return or refund",
src/content/policies/faq.json:156:    "en": "Orders and returns"
src/content/policies/faq.json:174:      "ar": "هل يمكن إرجاع الجهاز بعد الاستلام؟",
src/content/policies/faq.json:178:      "ar": "{{return_window}}. {{refund_method}}.",
src/content/policies/faq.json:179:      "en": "{{return_window}}. {{refund_method}}."
src/content/policies/faq.json:182:      "decision_no_returns",
src/content/policies/faq.json:183:      "decision_refund_method",
src/content/admin.ar.js:493:      refund: 'سياسة الاستلام والتسليم',
src/pages/store/PolicyPage.jsx:30: * Policy pages (/privacy /terms /returns /delivery /contact) from src/content/policies, Arabic by default,
src/pages/store/PolicyPage.jsx:32: * @param {{slug: 'privacy'|'terms'|'returns'|'delivery'|'contact'}} props
src/content/policies/returns.json:2: "slug": "returns",
src/content/policies/returns.json:3: "path": "/returns",
src/content/policies/returns.json:6:  "en": "Returns and Refunds"
src/content/policies/returns.json:50:      "ar": "{{return_window}}.",
src/content/policies/returns.json:51:      "en": "{{return_window}}."
src/content/policies/returns.json:54:      "decision_no_returns",
src/content/policies/returns.json:61:      "ar": "{{refund_method}}.",
src/content/policies/returns.json:62:      "en": "{{refund_method}}."
src/content/policies/returns.json:65:      "decision_refund_method"
src/content/policies/returns.json:71:      "en": "The website and the app have no step for sending a device back or for a refund, and there is no order status for it. If the defect shows at receipt, tell the shop right away."
src/content/policies/terms.json:142:      "en": "The shop team reviews the transfer receipt. If it is accepted the order becomes \"Confirmed\". If it is rejected while the price is still locked, the order returns to \"Awaiting ban
src/components/store/StoreFooter.jsx:72:              <li><Link to="/returns" className={styles.footerLink}>المرتجعات</Link></li>
src/content/policies/values.json:12:  "return_window": {
src/content/policies/values.json:13:    "ar": "لا يوجد إرجاع بعد الاستلام. يعاين العميل الجهاز عند الاستلام، فإذا ظهر فيه عيب تقني واضح يمنع الاستخدام العادي ولم يُذكر في صفحة الجهاز، يُرد إليه المبلغ المدفوع فورًا. وفي غير هذه ال
src/content/policies/values.json:14:    "en": "There are no returns after receipt. The customer inspects the device on receipt. If it has a clear technical defect that prevents normal use and was not stated on the device page, the
src/content/policies/values.json:16:  "refund_method": {
src/content/policies/values.json:18:    "en": "The full amount paid is refunded by transfer to the account the customer paid from."
src/pages/admin/AdminSettingsPage.jsx:120:        policy_return: formData.returns_note || formData.policy_return || '',
src/pages/admin/AdminSettingsPage.jsx:122:        returns_note: formData.returns_note || '',
src/pages/admin/AdminSettingsPage.jsx:506:              <label className={styles.fieldLabel} htmlFor="returns_note">
src/pages/admin/AdminSettingsPage.jsx:510:                id="returns_note"
src/pages/admin/AdminSettingsPage.jsx:511:                name="returns_note"
src/pages/admin/AdminSettingsPage.jsx:514:                value={formData.returns_note || ''}
src/pages/admin/AdminSettingsPage.jsx:516:                placeholder="مثال: عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ، ولا إرجاع بعد الاستلام."
```
