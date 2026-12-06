# Admin deploy checklist (round C.7: custom options, admin errors, version guard)

HelioHost has no shell and no CI: files are uploaded by hand and the database is updated by ONE internal HTTP call
(`POST /api/v1/internal/upgrade`, header `X-Cron-Token`). Order matters: **API first, then the admin/web build.**
An admin build uploaded without its API files is what produced the silent 404s; the admin now says so in one line
(More sheet and product form), but upload in this order anyway.

## 1. API files to upload (wex-api, branch fix/round-c)

Upload into the core folder (`_wex_core/` or your core dir name), same relative paths:

| File | Why |
|---|---|
| `app/Config/Routes.php` | new route `GET /api/v1/version` |
| `app/Controllers/Api/V1/VersionController.php` | NEW: build stamp + feature keys (read-only, no secrets) |
| `app/Libraries/SpecSeedData.php` | Windows 11/10 Home and Pro (`OS_OPTIONS`), graphics name allowed for integrated graphics |
| `app/Libraries/SpecSchema.php` | legacy schema (what the live site uses today) accepts the editions and `gpu_model` for integrated graphics |
| `app/Libraries/SpecEngineSeeding.php` | `topUpOptions()`: adds missing seed options to existing engine fields (insert only) |
| `app/Database/Migrations/2026-12-19-000001_SpecOptionsTopUp.php` | NEW migration, run by the upgrade call |
| `build-stamp.json` (core root, optional) | `{"commit":"<short hash>","built_at":"<ISO date>"}`; the CI package writes it. Without it `/version` answers `commit: null` (the feature keys still work) |

Web root (not the core):

| File | Why |
|---|---|
| `.htaccess` (from `deploy/heliohost/root.htaccess`, core dir substituted) | serves `/admin/version.json` with `Cache-Control: no-store` |

Migrations in this round: **one**, `2026-12-19-000001_SpecOptionsTopUp` (additive, idempotent, does nothing while the
spec engine is empty).

## 2. Run the database update (no shell needed)

```
T=<CRON_TOKEN from the core .env>
U=https://wex-technology.com/api/v1/internal/upgrade
curl -s -m 60 -X POST -H "X-Cron-Token: $T" $U
```

Expect `"migrated": true`. Running it twice is safe.

Optional, recommended (turns on the spec engine so custom options are saved to the shared list for every admin, see
`wex-api/docs/SPEC-ENGINE-ROLLOUT.md`; take a database backup first):

```
H='Content-Type: application/json'
curl -s -m 60 -X POST -H "$H" -H "X-Cron-Token: $T" -d '{"specs":"audit"}'   $U
curl -s -m 60 -X POST -H "$H" -H "X-Cron-Token: $T" -d '{"specs":"dry-run"}' $U
curl -s -m 60 -X POST -H "$H" -H "X-Cron-Token: $T" -d '{"specs":"apply"}'   $U
curl -s -m 60 -X POST -H "$H" -H "X-Cron-Token: $T" -d '{"specs":"reindex"}' $U
```

Without the import the admin still works: custom values are applied to the product and remembered in the browser; they
are just not added to the shared list.

## 3. Verify the API (before touching the admin)

```
curl -s -m 5 https://wex-technology.com/api/v1/version
```

Must answer 200 with `features` containing `version`, `spec_os_editions`, `spec_option_add` (and `spec_engine: true`
after the optional import). A 404 here means `Routes.php` / `VersionController.php` did not upload: stop and fix.

```
curl -s -m 5 https://wex-technology.com/api/v1/spec-schema | grep -o 'Windows 11 Pro'
```

Must print `Windows 11 Pro` (legacy schema updated).

## 4. Upload the admin/web build (wex-web `dist/`)

Upload the whole `dist/` (it contains the admin) EXCEPT `dist/.htaccess`: the root `.htaccess` comes from the API
package (it routes `/api` to PHP; the web one does not). `dist/` now includes `admin/version.json` and
`.well-known/assetlinks.json` (turn on "Show Hidden Files" in cPanel, see `UPDATE-GUIDE.md`).

## 5. Verify the admin

```
curl -s -m 5 https://wex-technology.com/admin/version.json
curl -s -m 5 -I https://wex-technology.com/admin/version.json | grep -i cache-control   # no-store
```

`requires` in `version.json` must be a subset of `features` from `/api/v1/version`. On the phone: admin, **More** sheet,
bottom: "لوحة الإدارة: <build> · <date>" and "الـ API: <commit>", and NO line starting "الخادم لا يدعم بعد".
That line (also shown at the top of the product form) names the missing feature when the API is older than the admin.

## Rollback

* Admin only: upload the previous `dist/`. The API changes are additive and compatible with the previous admin.
* API: the top-up only inserted options (ids listed in `writable/spec-options-topup-*.json`); leaving them is harmless.
