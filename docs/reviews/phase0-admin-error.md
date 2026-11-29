# Phase 0: admin "إضافة جهاز جديد" save shows the generic toast

Read-only investigation (no commits, no builds). Toast text: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل."

## Verdict

1. The toast string is the API's *production masking* message, not a web string. It exists only at
   `wex-api/app/Language/ar/Api.php:13` (`server_error`) and is emitted by
   `wex-api/app/Libraries/ApiExceptionHandler.php:50-55` for **any non-ApiException Throwable when
   ENVIRONMENT === 'production'** (status forced to 500, real message dropped, only a log line at :65-72).
   So the request threw an unhandled exception server-side (DB/PHP error), i.e. a real bug, not validation.
2. The accessory/array-spec logic is NOT the cause. Verified by running the pure functions
   (`SpecSchema::validate/clean/labelMap`) for an accessory:
   - `connection` is `input: segmented` (single value) at `app/Libraries/SpecSchema.php:159`. An array like
     `['bluetooth','wireless_24']` gives a clean 422 `spec_data.connection` ("اختر قيمة من القائمة: الاتصال")
     via the `is_scalar` guard (`SpecSchema.php:~245`), which the web maps to a red field
     (`formLogic.js:109-118 mapServerErrors`). No 500.
   - `compat` is `multi` (array OK), validates and renders ("لابتوب، هاتف").
   - So "multiple connection types" is a **product/schema gap** (mouse can be BT + 2.4G but schema allows one),
     surfaced as a field error, not the generic toast.
3. Most probable real cause of the 500: **database schema behind the code** (migrations not applied).
   `ProductService::createProduct` (`app/Services/ProductService.php:466-489`) inserts columns
   `subcategory, spec_data, needs_review, is_draft, compare_at_price` (+ `search_text` update at :493). Those come from
   migrations `2026-11-28-000001_AddProductSpecSchemaColumns`, `-000003_CreatePromotionsAndCompareAtPrice`,
   `2026-11-26-000003_AddProductSearchText`. A DB missing them throws `DatabaseException: no such column / Unknown column`.
   Evidence: local `writable/database/wex.sqlite` has migrations only up to `2026-11-26-000004` and its `products` table has
   none of `subcategory spec_data specs_legacy needs_review is_draft compare_at_price`. Any save (not only accessories)
   would 500 on such a DB; edit/PATCH too (`updateProduct` :535-573 writes the same fields). Production DB was not
   inspected here (no access), so this is unconfirmed there: the prod `writable/logs/log-*.log` line
   `ERROR - [500] <message> in <file>:<line>` (ApiExceptionHandler.php:65) will state the exact exception.
   Deploy path that must run migrations: `php spark migrate --all` (docs/DEPLOYMENT.md:120) or
   `InternalController::upgrade` (app/Controllers/Api/V1/InternalController.php:74).
4. Secondary latent 500 (arrays): `SpecSchema::isVisible` does `in_array((string) $cur, ...)` at `SpecSchema.php:197`
   where `$cur` is a spec value; if a conditional-parent field (`cpu_family`, `gpu_kind`; :95, :105) ever receives an array,
   "Array to string conversion" becomes an ErrorException -> masked 500. Not hit by accessories; harden anyway.
   Also `validate()` runs `isVisible` for every schema field before type checks, so a malformed parent is not 422'd first.

## Why the real message is hidden (chain)

- wex-api: `ApiExceptionHandler.php:46-56` masks message in production; `meta` (class/file/line) only in non-production.
  No request id is returned to the UI that admins could quote (header `X-Request-Id` is set at :78-82 but unused by web).
- wex-web `src/api/client.js:307-322`: builds `ApiError(json.message, status, errors)`; so the Arabic server_error
  text passes straight through.
- `src/pages/admin/AdminProductFormPage.jsx:405-412`: `mapServerErrors(err.errors)` is empty (500 has no errors), then
  `hasArabic(err.message) ? err.message : 'تعذّر حفظ الجهاز...'`. The masked text IS Arabic, so it is shown verbatim and
  the web fallback never fires. Result: no status, no hint, no request id, no field.
- `src/api/errorMapper.js` / `src/utils/errorMapper.js` are not used by this form's catch (it calls `hasArabic` inline),
  so their 500 mapping ("حدث خطأ في الخادم...") never applies here.
- Image upload failures after create are swallowed (`AdminProductFormPage.jsx:~389-394`), not related.

## Toast covers the sticky save bar

- `.stickyBottomBar` (`AdminProductFormPage.module.css:422-436`): fixed, `bottom: 56px + safe-area` (<768px), z-index 350
  (`tokens.css:329`), ~64px tall, so it occupies roughly 56-120px from the bottom.
- Toast container (`components/common/Toast.module.css:1-20`): fixed, `bottom: var(--bottom-offset)=68px + 12px + safe-area`
  (`tokens.css:205`), z-index 600 -> sits at ~80px, **inside the save bar's band and above it**, covering the
  "حفظ / مسودة" buttons exactly when the user needs to retry. >=1024px: toast `bottom:24px; inset-inline-start:24px`
  overlaps the bar (`inset-inline-start:240px`) partly because the toast is 400px wide. Toast offset ignores
  `--admin-sticky-action-h` (`tokens.css:342`), which already exists for page padding.

## Proposed fix

Phase 1 (API, small, safe)
1. Ops: run `php spark migrate --all` on prod (or hit the guarded upgrade route); confirm via
   `SELECT version FROM migrations` includes 2026-11-28-000001..2026-11-29-000002. Read the prod 500 log line to confirm.
2. `ApiExceptionHandler`: in production still return a stable machine `code` (e.g. `server_error`) and the `X-Request-Id`
   in the JSON body (`meta.request_id`), and log that id (include it in the `log_message` at :65). Keep exception text hidden.
3. Add a schema-drift guard: on `DatabaseException` for `products`, return 503 with Arabic "قاعدة البيانات تحتاج تحديثاً"
   (or run a boot-time check in `/health`) so it is distinguishable from random 500s.
4. `SpecSchema::isVisible`: `if (is_array($cur)) return false;` before the string cast (:196-197); add a unit test.
5. Product decision: allow multiple connections. Change `connection` to `multi` (wired/bluetooth/wireless_24), keep a back-compat
   path (scalar -> `[scalar]`) in `clean()`/`validate()`, and update display `{connection}` (render already joins arrays at SpecSchema `render`).
   Add `ProductFormContractTest` cases: accessory create with arrays (compat + connection), and with missing migrated columns not applicable.

Phase 3 (web)
6. `AdminProductFormPage.jsx:405-412`: for `status >= 500` show a distinct toast ("تعذّر الحفظ بسبب خطأ في الخادم. رمز المرجع: <request_id>") and keep
   form state; keep field-level errors for 422. Use `mapApiError` consistently here; stop treating any Arabic text as safe.
7. Toast: raise offset above admin save bar on admin routes (`bottom: calc(var(--admin-tabbar-h) + var(--admin-sticky-action-h) + 12px)`),
   or place toasts at top on admin; and keep the save buttons uncovered (pointer-events none already, but visually blocking).
8. Add `SpecField` multi-select for `connection` once the API accepts arrays; client `cleanSpecs` already passes arrays through.
