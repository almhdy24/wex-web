# WEX release verification: runs every static checker over wex-web, wex-api and wex-app.
# Run with:  bash tools/verify_all.sh            (all steps)
#            ONLY=colors,web-rules bash tools/verify_all.sh      (subset; names via --list)
#            bash tools/verify_all.sh --list
# Roots: WEX_WEB, WEX_API, WEX_APP (default: sibling dirs of wex-web). Exit 0 only when every step passes.
# Every failing step prints its findings as file:line. Full logs: $WEX_VERIFY_LOG (default under $TMPDIR).
# WEX_SKIP_DIST=1 ignores the stale local dist/ build output (it is untracked; CI rebuilds it).
# Not run here (CI only, too heavy for a phone): phpunit full suite, flutter test, vitest, vite build, eslint.
# No `exec` shebang on purpose (Termux has no /usr/bin/env); call it through bash.

TOOLS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEX_WEB="${WEX_WEB:-$(cd "$TOOLS/.." && pwd)}"
WEX_API="${WEX_API:-$(cd "$WEX_WEB/.." && pwd)/wex-api}"
WEX_APP="${WEX_APP:-$(cd "$WEX_WEB/.." && pwd)/wex-app}"
export WEX_WEB WEX_API WEX_APP WEX_API_DIR="$WEX_API"
LOG="${WEX_VERIFY_LOG:-${TMPDIR:-/data/data/com.termux/files/usr/tmp}/wex-verify-$$}"
MAXLINES="${VERIFY_MAX_LINES:-80}"
mkdir -p "$LOG"

STEPS=(colors flutter-ui flutter-rules web-rules php-rules copy-app copy-all copy-round-c copy-returns copy-strings contrast-app contrast-web manifests
  web-claims web-i18n web-layout web-duplicate-messages web-css-classes web-layout-contract web-contract web-copy
  web-admin-english web-api-surface web-css-modules docs-openapi docs-tokens docs-policies api-plain-tests)

if [ "${1:-}" = "--list" ]; then printf '%s\n' "${STEPS[@]}"; exit 0; fi
[ -n "${1:-}" ] && ONLY="$1"

for d in "$WEX_WEB" "$WEX_API" "$WEX_APP"; do
  [ -d "$d" ] || { echo "FAIL verify_all: repo root missing: $d (set WEX_WEB / WEX_API / WEX_APP)"; exit 2; }
done
for t in python3 node php rg; do
  command -v "$t" >/dev/null 2>&1 || { echo "FAIL verify_all: required tool missing: $t"; exit 2; }
done

# Termux grep is broken on some phones; wex-app/tools/verify_ui.sh pipes through `grep -v`. Provide a tiny shim.
if ! echo a | grep -q a >/dev/null 2>&1; then
  mkdir -p "$LOG/shim"
  { printf '#!%s\n' "$BASH"; cat <<'SHIM'
# minimal grep on top of ripgrep: supports -v -q -E -F -i -c -n -e PATTERN (BRE treated as fixed string)
inv=""; quiet=""; fixed="-F"; extra=(); pat=""
while [ $# -gt 0 ]; do
  case "$1" in
    -v) inv="-v";; -q) quiet="-q";; -E|-P) fixed="";; -F) fixed="-F";; -i) extra+=("-i");; -c) extra+=("-c");; -n) extra+=("-n");;
    -e) shift; pat="$1";; --) shift; break;; -*) ;; *) if [ -z "$pat" ]; then pat="$1"; else break; fi;;
  esac
  shift
done
exec rg $inv $quiet $fixed "${extra[@]}" --no-heading --color never -e "$pat" "$@"
SHIM
  } > "$LOG/shim/grep"
  chmod +x "$LOG/shim/grep"
  export PATH="$LOG/shim:$PATH"
fi

selected() {
  [ -z "${ONLY:-}" ] && return 0
  case ",$ONLY," in *",$1,"*) return 0;; esac
  return 1
}

FAILED=()
SUMMARY=()
START_ALL=$(date +%s)

# run NAME DIR CMD...   (DIR = working directory)
run() {
  local name="$1" dir="$2"; shift 2
  selected "$name" || return 0
  local t0 t1 rc
  t0=$(date +%s)
  ( cd "$dir" && "$@" ) > "$LOG/$name.log" 2>&1
  rc=$?
  t1=$(date +%s)
  if [ "$rc" -eq 0 ]; then
    SUMMARY+=("PASS  $name ($((t1 - t0))s)")
  else
    SUMMARY+=("FAIL  $name ($((t1 - t0))s, exit $rc)")
    FAILED+=("$name")
    echo "=== FAIL $name (exit $rc) log: $LOG/$name.log"
    head -n "$MAXLINES" "$LOG/$name.log" | cut -c1-300
    local total; total=$(wc -l < "$LOG/$name.log")
    [ "$total" -gt "$MAXLINES" ] && echo "... $((total - MAXLINES)) more lines in $LOG/$name.log"
  fi
}

# a) legacy colours / token names across web, admin, app, api, manifests, dist
run colors "$TOOLS" python3 legacy_colors.py
# b) Flutter: wex-app/tools/verify_ui.sh (existing) + the extra rules
run flutter-ui "$WEX_APP" bash tools/verify_ui.sh "$WEX_APP" "$WEX_WEB/src" "$WEX_API"
run flutter-rules "$TOOLS" python3 flutter_rules.py
# c) web + admin
run web-rules "$TOOLS" python3 web_rules.py
# d) php
run php-rules "$TOOLS" python3 php_rules.py
# e) copy
run copy-app "$WEX_APP" python3 tools/lint_copy.py --root "$WEX_APP/lib" --glossary "$WEX_WEB/docs/copy-glossary.json"
run copy-all "$TOOLS" python3 lint_copy_all.py
run copy-round-c "$TOOLS" python3 lint_round_c.py
run copy-returns "$TOOLS" python3 lint_returns.py
run copy-strings "$TOOLS" python3 gen_strings.py --check
# f) contrast
run contrast-app "$WEX_APP" python3 tools/check_contrast.py --root "$WEX_APP"
run contrast-web "$WEX_WEB" node scripts/check-contrast.mjs
# g) manifests + service worker cache names
run manifests "$TOOLS" python3 manifest_rules.py
# existing web guards (package.json check:all plus the three that are not in it)
for s in claims:check-claims.mjs i18n:check-i18n.mjs layout:check-layout.mjs duplicate-messages:check-duplicate-messages.mjs \
  css-classes:check-css-classes.js layout-contract:check-layout-contract.js contract:contract-check.js copy:check-copy.mjs \
  admin-english:check-admin-english.mjs api-surface:check-api-surface.mjs css-modules:check-css-modules.mjs; do
  run "web-${s%%:*}" "$WEX_WEB" node "scripts/${s#*:}"
done
# h) docs consistency: routes vs openapi + API-INVENTORY, generated files in sync
run docs-openapi "$WEX_API" php tools/check_openapi_routes.php --strict-inventory "--inventory=$WEX_WEB/docs/API-INVENTORY.md"
run docs-tokens "$WEX_WEB" python3 scripts/gen_tokens.py --check
run docs-policies "$WEX_WEB" node scripts/build_policies.mjs --check
# plain PHP logic checks (no framework boot, no database): order state machine, promotions, staff activity, error contract
plain_php() { local f rc=0; for f in tests/order_logic_check.php tests/promotions_check.php tests/staff_activity_check.php tests/error_contract_check.php; do
  [ -f "$f" ] || continue; echo "-- $f"; php "$f" || rc=1; done; return $rc; }
run api-plain-tests "$WEX_API" plain_php

echo
echo "================ verify_all summary ($(( $(date +%s) - START_ALL ))s) ================"
printf '%s\n' "${SUMMARY[@]}"
if [ "${#FAILED[@]}" -gt 0 ]; then
  echo "RESULT: FAIL (${#FAILED[@]} step(s): ${FAILED[*]})"
  exit 1
fi
echo "RESULT: OK"
exit 0
