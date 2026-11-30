"""PWA manifest + service worker rules (rule g).

For public/manifest.webmanifest and public/admin-manifest.webmanifest (and dist/ copies when present):
  name, short_name, lang == ar, dir == rtl, id, start_url, scope, display, icons with 192 + 512 (purpose any)
  and a 512 maskable icon whose file exists, theme_color/background_color are tokens from tokens/tokens.json.
Service worker (src/sw.js, src/utils/swCaches.js, dist/sw.js when present): every cache name must carry the
build version (wex-v<buildId>-<kind>); no literal unversioned cache names, no caches.open('literal').
Usage: python3 tools/manifest_rules.py [--web DIR]
"""
import json
import os
import re
import sys

from wexcommon import Report, parse_roots, read_text

REQUIRED = ["name", "short_name", "lang", "dir", "id", "start_url", "scope", "display", "icons", "theme_color", "background_color"]


def token_colors(web):
    t = json.loads((web / "tokens/tokens.json").read_text(encoding="utf-8"))
    vals = set()
    for grp in ("color", "dark"):
        for v in (t.get(grp) or {}).values():
            if isinstance(v, str) and v.startswith("#"):
                vals.add(v.upper())
    return vals


def line_of(text, needle):
    i = text.find(needle)
    return text.count("\n", 0, i) + 1 if i >= 0 else 1


def check_manifest(rep, web, p, tokens):
    t = read_text(p)
    if t is None:
        rep.fail(p, 1, "manifest", "manifest file missing")
        return
    try:
        m = json.loads(t)
    except Exception as e:
        rep.fail(p, 1, "manifest", f"invalid JSON: {e}")
        return
    for k in REQUIRED:
        if k not in m or m[k] in ("", None, []):
            rep.fail(p, 1, "manifest-field", f"missing field '{k}'")
    if m.get("lang") != "ar" and "lang" in m:
        rep.fail(p, line_of(t, '"lang"'), "manifest-field", f"lang must be 'ar', is {m.get('lang')!r}")
    if m.get("dir") != "rtl" and "dir" in m:
        rep.fail(p, line_of(t, '"dir"'), "manifest-field", f"dir must be 'rtl', is {m.get('dir')!r}")
    if m.get("display") not in ("standalone", "fullscreen", "minimal-ui") and "display" in m:
        rep.fail(p, line_of(t, '"display"'), "manifest-field", f"display must be standalone, is {m.get('display')!r}")
    for k in ("theme_color", "background_color"):
        v = str(m.get(k, "")).upper()
        if v and v not in tokens:
            rep.fail(p, line_of(t, f'"{k}"'), "manifest-token", f"{k} {m.get(k)} is not a colour token in tokens/tokens.json")
    icons = m.get("icons") or []
    has = {"192": False, "512": False, "maskable": False}
    for ic in icons:
        sizes = str(ic.get("sizes", ""))
        purpose = str(ic.get("purpose", "any"))
        src = str(ic.get("src", ""))
        f = web / "public" / src.split("?")[0].lstrip("/")
        if not f.exists() and not (web / src.split("?")[0].lstrip("/")).exists():
            rep.fail(p, line_of(t, src), "manifest-icon", f"icon file not found: {src}")
        if "192x192" in sizes and "any" in purpose:
            has["192"] = True
        if "512x512" in sizes and "any" in purpose:
            has["512"] = True
        if "maskable" in purpose and "512x512" in sizes:
            has["maskable"] = True
    for k, ok in has.items():
        if not ok:
            rep.fail(p, line_of(t, '"icons"'), "manifest-icon", {"192": "no 192x192 icon with purpose any", "512": "no 512x512 icon with purpose any",
                                                                  "maskable": "no 512x512 maskable icon"}[k])


def check_sw(rep, web):
    sw = web / "src/sw.js"
    caches = web / "src/utils/swCaches.js"
    t = read_text(sw)
    if t is None:
        rep.fail(sw, 1, "sw-cache", "src/sw.js missing")
        return
    c = read_text(caches) or ""
    if not re.search(r"v\$\{\s*buildId\s*\}", c):
        rep.fail(caches, 1, "sw-cache", "cacheName() no longer embeds the build version (expected `wex-v${buildId}-${kind}`)")
    for i, ln in enumerate(t.split("\n"), 1):
        code = re.sub(r"//.*$", "", ln)
        m = re.search(r"cacheName\s*:\s*(['\"`])([^'\"`]+)\1", code)
        if m:
            rep.fail(sw, i, "sw-cache", f"literal unversioned cache name {m.group(2)!r} (use cacheName(BUILD_ID, kind))", ln)
        if re.search(r"caches\.open\(\s*['\"`]", code):
            rep.fail(sw, i, "sw-cache", "caches.open() with a literal name (must be versioned)", ln)
        if re.search(r"cacheName\s*:", code) and "cacheName(" not in code and not m:
            rep.fail(sw, i, "sw-cache", "cacheName option is not produced by cacheName(BUILD_ID, kind)", ln)
    if "BUILD_ID" not in t or "staleCacheNames" not in t:
        rep.fail(sw, 1, "sw-cache", "service worker must use BUILD_ID and delete stale caches (staleCacheNames)")
    vite = read_text(web / "vite.config.js") or ""
    if "__WEX_BUILD_ID__" not in vite:
        rep.fail(web / "vite.config.js", 1, "sw-cache", "vite config does not define __WEX_BUILD_ID__")
    dsw = web / "dist/sw.js"
    if dsw.exists() and not os.environ.get("WEX_SKIP_DIST"):
        d = read_text(dsw) or ""
        for m in re.finditer(r"cacheName\s*:\s*[\"'`]([^\"'`]+)[\"'`]", d):
            if not re.search(r"^wex-v[\w.\-]+-", m.group(1)):
                rep.fail(dsw, d.count("\n", 0, m.start()) + 1, "sw-cache", f"dist/sw.js cache name {m.group(1)!r} is not versioned")


def check_html_theme(rep, web, tokens):
    p = web / "index.html"
    t = read_text(p) or ""
    for m in re.finditer(r'<meta\s+name="theme-color"\s+content="([^"]+)"', t):
        if m.group(1).upper() not in tokens:
            rep.fail(p, t.count("\n", 0, m.start()) + 1, "manifest-token", f"theme-color meta {m.group(1)} is not a colour token")


def main():
    web, _, _, _ = parse_roots()
    rep = Report("manifest_rules")
    tokens = token_colors(web)
    for rel in ("public/manifest.webmanifest", "public/admin-manifest.webmanifest"):
        check_manifest(rep, web, web / rel, tokens)
    for rel in ("dist/manifest.webmanifest", "dist/admin-manifest.webmanifest"):
        if (web / rel).exists() and not os.environ.get("WEX_SKIP_DIST"):
            check_manifest(rep, web, web / rel, tokens)
    check_sw(rep, web)
    check_html_theme(rep, web, tokens)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
