"""Web store + admin source rules (rule c). Scans src/, index.html and public/*.html of wex-web.

  css-gradient     linear/radial/conic-gradient other than var(--hero-gradient) (token files exempt)
  css-backdrop     backdrop-filter anywhere (css, inline styles)
  css-shadow       box-shadow other than none/inherit/var(--shadow...) (token files exempt)
  css-physical     margin/padding/border-left|right, left:/right:, text-align:left|right, float:left|right
  dialog           alert( confirm( prompt( (window.* too); use the app modal / toast
  emoji            emoji or pictographic symbol in source (use icons)
  console-log      console.log/debug/info in production code (tests, scripts excluded)
  ts-any           `any` type or @ts-ignore/@ts-nocheck in .ts/.tsx (and @ts-ignore anywhere)

Allowlists: tools/web_physical_allowlist.txt (css-physical) and tools/web_allowlist.txt (other rules),
format `path-substring|rule|reason[|line-needle]`. Every entry needs a reason.
Usage: python3 tools/web_rules.py [--web DIR]
"""
import re
import sys

from wexcommon import EMOJI_RE, HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text

TOKEN_FILES = ("src/styles/tokens.css", "tokens/extra.css")
GRAD = re.compile(r"(?:linear|radial|conic|repeating-linear|repeating-radial)-gradient\s*\(", re.I)
BACKDROP = re.compile(r"backdrop-filter|backdropFilter", re.I)
SHADOW = re.compile(r"box-shadow\s*:\s*([^;}]*)|boxShadow\s*:\s*['\"`]([^'\"`]*)", re.I)
SHADOW_OK = re.compile(r"^\s*(none|inherit|initial|unset|var\(\s*--shadow[\w-]*)", re.I)
PHYS = re.compile(
    r"(?:^|[;{\s])(?:margin-(?:left|right)|padding-(?:left|right)|border-(?:left|right)(?:-(?:width|color|style))?|"
    r"(?:left|right))\s*:\s*[^;}]+|text-align\s*:\s*(?:left|right)\b|float\s*:\s*(?:left|right)\b", re.I)
DIALOG = re.compile(r"(?<![\w.$])(?:window\.)?(alert|confirm|prompt)\s*\(")
CONSOLE = re.compile(r"\bconsole\.(log|debug|info)\s*\(")
TS_ANY = re.compile(r":\s*any\b|\bas\s+any\b|<\s*any\s*>|\bany\s*\[\]|Array<any>|Record<[^>]*,\s*any>")
TS_IGNORE = re.compile(r"@ts-(?:ignore|nocheck)")


def strip_css_comments(t):
    return re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), t, flags=re.S)


def main():
    web, _, _, _ = parse_roots()
    rep = Report("web_rules")
    allow_p = load_allowlist(HERE / "web_physical_allowlist.txt")
    allow = load_allowlist(HERE / "web_allowlist.txt")
    files = list_files(web, {".css", ".js", ".jsx", ".ts", ".tsx", ".html", ".mjs"}, ("src", "index.html", "public"))
    for p in files:
        rel = str(p.relative_to(web)).replace("\\", "/")
        is_test = "/__tests__/" in f"/{rel}" or re.search(r"\.(test|spec)\.[jt]sx?$", rel)
        t = read_text(p)
        if t is None:
            continue
        is_css = p.suffix == ".css" or p.suffix == ".html"
        is_code = p.suffix in (".js", ".jsx", ".ts", ".tsx", ".mjs")
        if p.suffix == ".css":
            t_scan = strip_css_comments(t)
        else:
            t_scan = t
        lines = t_scan.split("\n")
        tokfile = any(rel.endswith(x) for x in TOKEN_FILES)
        for i, ln in enumerate(lines, 1):
            if is_test:
                continue
            if (is_css or is_code) and GRAD.search(ln) and not tokfile and "var(--hero-gradient)" not in ln:
                if not allowed(allow, rel, "css-gradient", ln):
                    rep.fail(p, i, "css-gradient", "gradient other than var(--hero-gradient)", ln)
            if (is_css or is_code) and BACKDROP.search(ln) and not allowed(allow, rel, "css-backdrop", ln):
                rep.fail(p, i, "css-backdrop", "backdrop-filter is banned", ln)
            if (is_css or is_code) and not tokfile:
                for m in SHADOW.finditer(ln):
                    val = m.group(1) if m.group(1) is not None else m.group(2)
                    if val is not None and not SHADOW_OK.match(val) and not allowed(allow, rel, "css-shadow", ln):
                        rep.fail(p, i, "css-shadow", "box-shadow other than the shadow token (var(--shadow-*))", ln)
                        break
            if p.suffix == ".css" and not tokfile:
                m = PHYS.search(ln)
                if m and not allowed(allow_p, rel, "css-physical", ln):
                    rep.fail(p, i, "css-physical", "physical direction property (use logical: margin-inline-*, inset-inline-*, text-align:start)", ln)
            if is_code:
                code = re.sub(r"(?<![:'\"`])//.*$", "", ln)
                if code.lstrip().startswith(("*", "/*")):
                    code = ""
                m = DIALOG.search(code)
                if m and not allowed(allow, rel, "dialog", ln):
                    rep.fail(p, i, "dialog", f"{m.group(1)}() is banned (use the shared modal/toast)", ln)
                if CONSOLE.search(code) and not allowed(allow, rel, "console-log", ln):
                    rep.fail(p, i, "console-log", "console.log/debug/info in production code", ln)
                if p.suffix in (".ts", ".tsx") and TS_ANY.search(ln) and not allowed(allow, rel, "ts-any", ln):
                    rep.fail(p, i, "ts-any", "`any` type (use a precise type or unknown)", ln)
                if TS_IGNORE.search(ln) and not allowed(allow, rel, "ts-any", ln):
                    rep.fail(p, i, "ts-any", "@ts-ignore/@ts-nocheck", ln)
            if not is_test and EMOJI_RE.search(ln) and not allowed(allow, rel, "emoji", ln):
                rep.fail(p, i, "emoji", "emoji / pictographic character (use an icon component)", ln)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
