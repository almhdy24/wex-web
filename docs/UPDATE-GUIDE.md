# Update guide: Android App Links file (`/.well-known/assetlinks.json`)

Google Play and Android verify App Links (and shared sign-in, `get_login_creds`) by fetching
`https://wex-technology.com/.well-known/assetlinks.json`. It must answer **200**, `Content-Type: application/json`,
**no redirect**, and never an HTML page. It holds only public data: the package name `com.wextechnology.wex_app` and
SHA-256 certificate fingerprints. Never put a keystore, password or private key anywhere near it.

## What is in it

| Fingerprint | What it is |
|---|---|
| `6F:F5:E0:8D:…:4A:E3` | Play **app signing** key (Play Console > App integrity). Required: it signs every Play install |
| `F8:F8:AE:96:…:05:8A` | in the live file (given by the owner) |
| `55:03:B1:B2:…:93:C3` | in the live file (given by the owner) |
| `97:E2:34:69:…:69:34` | **upload** key; signs the APKs built by CI (sideloaded installs) |

Source: `wex-web/public/.well-known/assetlinks.json`. To add a key, add its SHA-256 (format `AA:BB:…`, 32 pairs,
upper case) to `sha256_cert_fingerprints`. If you prepare an entry before you have the value, write
`PASTE_<NAME>_SHA256_FROM_PLAY_CONSOLE`: **the build fails** (`npm run build` runs `scripts/check-assetlinks.mjs`)
until a real fingerprint replaces it, so a placeholder can never be published.

## Where it ships

* Web build: Vite copies `public/.well-known/` into `dist/.well-known/`; the build fails if it is missing.
* Release zip (`wex-api/scripts/package-deploy.sh`, CI) and upgrade zip (`make-upgrade-zip.sh`): both fail when
  `unzip -l` does not list `.well-known/assetlinks.json`. Check yourself:

```
unzip -l wex-technology-release-<version>.zip | awk '$4 ~ /well-known/'
#        0  …   .well-known/
#      ~700 …   .well-known/assetlinks.json
```

* `.htaccess` (root one from `wex-api/deploy/heliohost/root.htaccess`, and `wex-web/public/.htaccess`):
  `RewriteRule ^\.well-known/ - [L]` before every other rewrite (never the SPA, never the API, a missing file is a
  real 404), the dot-file guard exempts `/.well-known/`, maintenance mode exempts it, `ForceType application/json`,
  and `Cache-Control: no-store` + `CDN-Cache-Control: no-store` (Cloudflare does not keep an old copy).

## Upload (cPanel File Manager, HelioHost)

1. File Manager > top right **Settings** > tick **Show Hidden Files (dotfiles)** > Save. Without it `.well-known`
   and `.htaccess` are invisible and easy to skip or overwrite.
2. Upload to the web root (`public_html/`, the folder that holds `index.html`):
   `public_html/.well-known/assetlinks.json`. Create the folder `.well-known` if it is missing (with the dot).
   When extracting the release zip in File Manager, the dot folders come with it; check they are there afterwards.
3. Do **not** upload `dist/.htaccess` from a plain web build over `public_html/.htaccess`: the root `.htaccess` comes
   from the release/upgrade zip (it routes `/api` to PHP; the web one does not).
4. Permissions: folder `0755`, file `0644`.

## Check (any terminal)

```
curl -sS -m 5 -o /dev/null -D - https://wex-technology.com/.well-known/assetlinks.json | grep -iE '^(HTTP|content-type|location|cf-cache-status|cache-control)'
#   HTTP/2 200 / content-type: application/json / no location: line / cf-cache-status: DYNAMIC (or BYPASS)
curl -sS -m 5 https://wex-technology.com/.well-known/assetlinks.json | python3 -m json.tool | grep -c ':..:..:'   # number of fingerprints
curl -sS -m 5 -L -o /dev/null -w '%{http_code} redirects=%{num_redirects}\n' https://wex-technology.com/.well-known/assetlinks.json
#   200 redirects=0
```

Google's own checker (same answer Android gets):
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://wex-technology.com&relation=delegate_permission/common.handle_all_urls`

## Cloudflare purge

If `cf-cache-status` shows `HIT`, or the body is still the old one: Cloudflare dashboard > wex-technology.com >
Caching > Configuration > **Purge Cache** > Custom Purge > URL:
`https://wex-technology.com/.well-known/assetlinks.json` > Purge. Run the curl check again.

## Play Console re-verification

Play Console > the app > **Grow users > Deep links** (or Setup > App integrity > shows the app signing SHA-256):
the domain `wex-technology.com` should read **Verified**. If it says not verified, after the curl check passes press
**Recheck verification**. On a phone: install the app, then Settings > Apps > Wex > Open by default > the domain must be
listed as verified (reinstall the app to force Android to re-check).
