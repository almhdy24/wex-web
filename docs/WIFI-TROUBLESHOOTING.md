# Wi-Fi troubleshooting: "no internet" in the app, site fine in Chrome

Symptom: the Play build of the app says there is no internet on some Wi-Fi networks. Mobile data works.
Chrome opens the site on the same Wi-Fi. The network reaches our host; something differs between Chrome and the app.

Nothing here changes DNS or deploys anything. Every command is read-only.

## 1. What was found (from the build machine, 2026-12-04)

| Check | Result |
| --- | --- |
| Name servers | `arya.ns.cloudflare.com`, `justin.ns.cloudflare.com`: DNS lives in **Cloudflare**, not cPanel |
| `A wex-technology.com` | `188.114.96.0`, `188.114.97.0` (Cloudflare edge, proxied) |
| `AAAA wex-technology.com` | `2a06:98c1:3120::`, `2a06:98c1:3121::` (Cloudflare edge, proxied) |
| `www.wex-technology.com` | **NXDOMAIN** (no record). The app uses the apex, so it is not involved, but a `www` link would fail |
| CAA | none |
| IPv4 connect, TLS | HTTP/2, TLS 1.3, chain OK: leaf `CN=wex-technology.com` (Let's Encrypt `YE2`) -> `Root YE` -> `ISRG Root X2` -> `ISRG Root X1` |
| HSTS | `strict-transport-security: max-age=31536000; includeSubDomains` |
| `http://` | `301` to `https://` on the same host (no host change, no `www`) |
| `GET /api/v1/health` | `204` (the app's server probe) |
| `GET /api/v1/app-config`, `/products` | `200` JSON |
| `HEAD` on any `/api/v1/...` | `404` (Cloudflare/origin treats HEAD differently). **The app never sends HEAD**; only GET |
| `alt-svc` | `h3=":443"` (Chrome may use QUIC, Dart never does) |
| IPv6 connect from the build machine | **not testable**: the Termux phone has no IPv6 route (`curl -6` fails in ~10 ms, locally) |

Conclusion for the records: **nothing is wrong in DNS or TLS**. The AAAA records are Cloudflare's own and answer from any working
IPv6 network. The failure is on the visitor's Wi-Fi side (a router that hands out IPv6 but does not route it, or a DNS that
fails for the app's resolver), which Chrome hides by racing IPv4/IPv6 and by using its own DNS. The fix is in the app
(connect by racing IPv4 and IPv6, a second DNS attempt, a proper "this network cannot reach the shop" message).

## 2. Checks you can run on the domain

Termux has `drill` instead of `dig`; use whichever you have.

```sh
H=wex-technology.com
# Records
drill A $H @1.1.1.1;  drill AAAA $H @1.1.1.1;  drill NS $H @1.1.1.1;  drill CAA $H @1.1.1.1
drill A www.$H @1.1.1.1            # NXDOMAIN today
# Does each family answer? (IPv6 only works from a network that has IPv6)
curl -4 -sS -o /dev/null --max-time 5 -w 'v4 %{http_code} connect=%{time_connect}s tls=%{time_appconnect}s\n' https://$H/api/v1/health
curl -6 -sS -o /dev/null --max-time 5 -w 'v6 %{http_code} connect=%{time_connect}s tls=%{time_appconnect}s\n' https://$H/api/v1/health
# Certificate chain
echo | openssl s_client -connect $H:443 -servername $H -showcerts 2>/dev/null | rg -i 'subject=|issuer=|s:|i:|Verify return'
# HSTS, HTTP version, redirects (GET, not HEAD: -I sends HEAD and shows a 404 on /api)
curl -sS -D - -o /dev/null --max-time 8 https://$H/api/v1/health | rg -i '^(HTTP|strict-transport|location|alt-svc)'
curl -sSIL --max-time 8 http://$H/ | rg -i '^(HTTP|location)'
```

Expected today: `v4 204`, `v6 204` (from an IPv6 network), `Verify return code: 0 (ok)`, one `301` from `http` to `https`.

Run the same `curl -6` from a phone or PC on the **failing Wi-Fi** (e.g. Termux on that Wi-Fi). If `-4` works and `-6` hangs or
fails there, the router's IPv6 is the cause (hypothesis 1).

## 3. If a record is wrong (what to change, and where)

Records are edited in **Cloudflare -> DNS -> Records** (not cPanel; cPanel/Plesk only serves the origin).

- **Missing `www`** (optional): add `CNAME www -> wex-technology.com`, **Proxied**, then a Redirect Rule `www -> apex` (301). Only
  needed if someone links `www.`; the app and the site use the apex.
- **AAAA missing or pointing at a non-Cloudflare address**: for a proxied record the value is Cloudflare's, never the origin's.
  A proxied `AAAA` that shows a different address means the record is grey-cloud (DNS only) and points at an origin that has no
  working IPv6. Fix: turn the proxy on (orange cloud), or delete that AAAA.
- Do **not** remove the AAAA to "fix" this issue: IPv6-only mobile networks (NAT64 aside) need it, and the app now handles a dead
  IPv6 path by itself. Cloudflare's "IPv6 Compatibility" switch (Network tab) is a last resort and not needed.
- **Certificate**: Cloudflare issues and renews it (SSL/TLS -> Edge Certificates). SSL mode must be **Full (strict)**; the chain
  above is the normal Let's Encrypt chain.
- **HSTS** is already on (`max-age` 1 year, `includeSubDomains`); do not add `preload` without checking every subdomain first.

## 4. Manual test steps on your phone

Use a Play (closed testing) build with `SHOW_AUTH_DEBUG=true` for step 0.

0. **Debug line.** With that build, trigger the failure. Under the top bar a muted line shows the last failing call
   (`/health  connectionError/SocketException`) and a second line such as
   `wifi | dns system v4:2 v6:2 12ms | v6 timeout 4000ms, v4 ok 130ms | ok 4130ms`:
   network type, which resolver strategy answered, how many addresses per family, each attempt's outcome and time. No tokens,
   emails, addresses or bodies are shown.
1. **Mobile data vs Wi-Fi.** Open the app on the failing Wi-Fi, then switch Wi-Fi off and use mobile data.
2. **Private DNS.** Settings -> Network -> Private DNS -> *Private DNS provider hostname* -> `dns.google`. Retry on the failing
   Wi-Fi. Then set it back to *Automatic* / *Off*.
3. **Another Wi-Fi.** Join a different Wi-Fi (a friend's, a hotspot from another phone).
4. **Chrome.** Open `https://wex-technology.com/api/v1/health` (blank page, status 204) on the failing Wi-Fi.

| Hypothesis | What you will see if it is the cause |
| --- | --- |
| 1. Dead IPv6 path | Old build: fails on that Wi-Fi only; works on data and on other Wi-Fi. Private DNS makes no difference. **New build: works** (debug line: `v6 timeout 4000ms, v4 ok ...ms`) |
| 2. Router DNS fails for the app | Setting Private DNS to `dns.google` **fixes the old build**; debug line shows `dns v4-only` or a lookup failure. New build retries the lookup per family and usually works without Private DNS |
| 3. Connectivity check wrong | The old build's line appears although `curl` works; the new model judges the internet only with independent probes. Debug line shows no probe/host failure |
| 4. Redirects / certificate | Fails on data too, or Chrome also shows a certificate/redirect problem; not expected from section 1 |
| 5. Timeouts too long/short | The state line shows late, only after a long wait, and clears itself; debug line durations near 4000/15000 ms |

New build on a Wi-Fi where the shop truly cannot be reached but the internet works: the line reads *the shop cannot be reached
from this network; try mobile data*. Saved data stays visible and the check repeats by itself (30 s, 60 s, 120 s).
