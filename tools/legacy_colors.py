"""Rule (a): no legacy brand colours or token names anywhere (web, admin, app, api, manifests, dist).

Matches case-insensitively: #HEX (also 8-digit alpha), 0xFFHEX / 0xHEX (Dart), and the same colour
written as rgb()/rgba()/Color.fromRGBO/fromARGB triplets. Token names teal-/royal/vivid are banned in code.
Usage: python3 tools/legacy_colors.py [--web DIR --api DIR --app DIR]
"""
import os
import re
import sys

from wexcommon import Report, list_files, parse_roots, read_text

OLD = {
    "Nile Night/teal": "0B1F2A 123242 0A7B83 14A0A8 076268 C9E7E9 E4F3F4 F7F6F2 EFEDE6 E6E3DA 5B6670 FFB020 E89A00 9A5B00 FFE3A8 FFF3DB 0F3A44 A7AEB4 111833",
    "indigo": "3E4EE8 3340D4 6A5CF0 5A54E6 2E3BC4",
    "royal blue": "0B3FBF 061A55 EAF3FF D5E2F7 4B5B85",
    "tailwind blue": "EFF6FF 1D4ED8",
}
HEX2SET = {h: grp for grp, hs in OLD.items() for h in hs.split()}
ALT = "|".join(HEX2SET)
HEX_RE = re.compile(rf"(?:#|0x(?:[0-9a-f]{{2}})?)({ALT})(?:[0-9a-f]{{2}})?(?![0-9a-f])", re.I)


def rgb_of(h):
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


TRIPLETS = {rgb_of(h): h for h in HEX2SET}
TRIPLE_RE = re.compile(r"(?<![\d.])(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?![\d])")
# token names: teal-500, --v2-teal, royal, vivid used as names
NAME_RE = re.compile(r"(?<![A-Za-z])teal[-_]?\d{2,3}|--[\w-]*teal|\bTagKind\.teal|\bPromoTheme\.teal|(?<![A-Za-z])royal(?![a-z])|(?<![A-Za-z])vivid(?![a-z])|(?<=[a-z-])Royal(?![a-z])|(?<=[a-z-])Vivid(?![a-z])", re.I)

TEXT_EXT = {".css", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".html", ".json", ".webmanifest", ".svg",
            ".dart", ".php", ".xml", ".yaml", ".yml", ".py", ".sh", ".gradle", ".kts", ".md", ".txt", ".plist"}
SKIP_NAMES = {"package-lock.json", "composer.lock", "pubspec.lock"}
# Files that legitimately mention the old values (they ARE the checker or its history).
SKIP_PATHS = ("/tools/legacy_colors.py", "/tools/meta_verify_all.py", "/tools/verify_all.sh",
              "/scripts/codemod_navy_names.py", "/tools/verify_allowlist.txt", "/tools/verify_ui.sh",
              "/docs/", "/PROGRESS.md", "/README.md", "/.claude/", "/test/", "/tests/", "/__tests__/",
              "/tools/web_rules.py", "/tools/php_rules.py", "/tools/flutter_rules.py", "/tools/manifest_rules.py",
              "/tools/lint_copy_all.py")


def scan_file(rep, p, name_rule=True):
    t = read_text(p)
    if t is None:
        return
    sp = str(p).replace("\\", "/")
    for i, ln in enumerate(t.split("\n"), 1):
        m = HEX_RE.search(ln)
        if m:
            rep.fail(p, i, "legacy-color", f"old colour {m.group(0)} ({HEX2SET[m.group(1).upper()]} set)", ln)
            continue
        for m in TRIPLE_RE.finditer(ln):
            tr = tuple(int(x) for x in m.groups())
            if tr in TRIPLETS and re.search(r"rgba?\(|fromRGBO|fromARGB|rgb|color", ln, re.I):
                rep.fail(p, i, "legacy-color", f"old colour {m.group(0)} as RGB ({HEX2SET[TRIPLETS[tr]]} set)", ln)
                break
        if name_rule and sp.rsplit(".", 1)[-1] in ("css", "js", "jsx", "ts", "tsx", "dart", "json", "html", "php", "mjs", "webmanifest"):
            m = NAME_RE.search(ln)
            if m:
                rep.fail(p, i, "legacy-token-name", f"old token name '{m.group(0)}' (use navy/primary)", ln)


def main():
    web, api, app, _ = parse_roots()
    rep = Report("legacy_colors")
    targets = []
    for root, only in ((web, None), (api, ("app", "public", "deploy", "scripts")), (app, ("lib", "tokens", "assets", "android", "web", "ios"))):
        if not root.exists():
            print(f"WARN {root} missing, skipped")
            continue
        for p in list_files(root, TEXT_EXT, only):
            targets.append(p)
    # dist is gitignored in wex-web but is the shipped artefact: scan it when present.
    dist = web / "dist"
    if dist.exists() and not os.environ.get("WEX_SKIP_DIST"):
        for p in dist.rglob("*"):
            if p.is_file() and p.suffix.lower() in TEXT_EXT and p not in targets:
                targets.append(p)
    for p in targets:
        sp = str(p).replace("\\", "/")
        if p.name in SKIP_NAMES or any(s in sp for s in SKIP_PATHS):
            continue
        # compiled dist bundles: skip the token-name rule (minified identifiers), keep colours
        scan_file(rep, p, name_rule="/dist/" not in sp)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
