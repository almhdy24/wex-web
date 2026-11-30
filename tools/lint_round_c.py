"""Round C copy lint (stdlib only): banned phrases, orphan period, '..', space before ، ؟, shared
strings integrity, toast length. Wired into tools/verify_all.sh as step `copy-round-c`.

Surfaces: everything tools/lint_copy_all.py scans (web+admin src, public html/policies, app lib, api app)
plus docs/copy/strings.ar.json. Exceptions: tools/round_c_allowlist.txt (`path|rule|reason|needle`, reason required).
Usage: python3 tools/lint_round_c.py [--web DIR --api DIR --app DIR]
"""
import json
import pathlib
import re
import sys

from wexcommon import AR, HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text
import lint_copy_all as base

LETTERS = "ء-يٱ-ۓ"
PREFIX = "(?:[وفبلك]?ال|[وفبلك])?"
DIACRITICS = re.compile("[ً-ٰٟـ⁠‌‍]")
TOAST_MAX = 70
TOAST_KEYS = re.compile(r"^(err\.(generic|offline|timeout|server|unauth|rate|validation)|cart\.added|product\.alert\.on)$")
PH = re.compile(r"\{([A-Za-z_]\w*)\}")


def norm(s):
    return re.sub(r"\s+", " ", DIACRITICS.sub("", s))


def load_banned(path):
    out = []
    for ln in pathlib.Path(path).read_text(encoding="utf-8").splitlines():
        if not ln.strip() or ln.startswith("#"):
            continue
        kind, term, *why = [x.strip() for x in ln.split("|")]
        t = re.escape(norm(term)).replace("\\ ", r"\s+")
        if kind == "word":
            pat = re.compile(f"(?<![{LETTERS}]){PREFIX}{t}(?![{LETTERS}])")
        else:
            pat = re.compile(t)
        out.append((f"banned:{term}", pat, f"banned phrase «{term}» ({why[0] if why else ''})"))
    return out


ORPHAN = [
    (re.compile(r"^\s*\.\s*$"), "string is only a period"),
    (re.compile(r"^\s*\.\s+\S"), "starts with a lone period"),
    (re.compile(f"(?<=[{AR}\\d%)]) +\\.\\s*$"), "period separated from the last word"),
    (re.compile(r"\n\s*\.\s*(?:\n|$)"), "period on its own line"),
]
TOAST_CALL = re.compile(
    r"(?<![\w.])(?:toast\w*\.(?:success|error|info|warning|show)|showToast|addToast|toastError|actionToast|success|info|warning)\(\s*"
    r"(?:\{[^{}]*?\b(?:title|message)\s*:\s*)?([\'\"`])((?:\\.|(?!\1).)*?)\1", re.S)
API_ERROR_CALL = re.compile(
    r"\bapiError\??\.?\(\s*[\w.?\[\]]+\s*,\s*([\'\"`])((?:\\.|(?!\1).)*?)\1", re.S)


def check_orphan(s):
    for pat, msg in ORPHAN:
        if pat.search(s):
            return msg
    return None


def toast_problem(text):
    t = re.sub(r"\$\{[^}]*\}", "X", text)
    t = norm(t)
    if len(t) > TOAST_MAX:
        return f"toast is {len(t)} characters (max {TOAST_MAX})"
    return None


def check_strings_json(rep, web, banned, allow, api, app):
    path = web / "docs/copy/strings.ar.json"
    text = read_text(path)
    if text is None:
        rep.fail(path, 1, "strings", "docs/copy/strings.ar.json missing")
        return
    seen = {}

    def hook(pairs):
        for k, _ in pairs:
            if k in seen:
                rep.fail(path, 1, "strings-unique", f"duplicate key {k}")
            seen[k] = 1
        return dict(pairs)

    data = json.loads(text, object_pairs_hook=hook)
    for k, v in data.items():
        line = next((i for i, ln in enumerate(text.splitlines(), 1) if ln.lstrip().startswith(json.dumps(k, ensure_ascii=False) + ":")), 1)
        if not re.fullmatch(r"[a-z][A-Za-z0-9]*(\.[A-Za-z0-9_]+)+", k):
            rep.fail(path, line, "strings-key", f"key {k} is not dotted lowerCamel", k)
        stripped = PH.sub("", v)
        if "{" in stripped or "}" in stripped:
            rep.fail(path, line, "strings-placeholder", "malformed placeholder", v)
        for rname, pat, level, msg, *_ in base.RULES:
            if level == "FAIL" and pat.search(v) and not allowed(allow, str(path), rname, v):
                rep.fail(path, line, rname, msg, v)
        for rname, pat, msg in banned:
            if pat.search(norm(v)) and not allowed(allow, str(path), rname, v):
                rep.fail(path, line, rname, msg, v)
        why = check_orphan(v)
        if why:
            rep.fail(path, line, "orphan-period", why, v)
        if TOAST_KEYS.match(k):
            prob = toast_problem(v)
            if prob:
                rep.fail(path, line, "toast-length", prob, v)
    # generated outputs must carry the identical placeholder set per key (web always; app/api when present)
    gens = [(web / "src/strings.g.js", "js")]
    for repo, rel, kind in ((app, "lib/l10n/strings.g.dart", "dart"), (api, "app/Language/ar/Strings.php", "php")):
        if (repo / rel).exists():
            gens.append((repo / rel, kind))
    for gp, kind in gens:
        gt = read_text(gp)
        if gt is None:
            rep.fail(gp, 1, "strings-generated", "generated strings file missing: run python3 tools/gen_strings.py")
            continue
        found = {}
        for m in re.finditer(r"""^\s*['"]([a-z][\w.]*)['"]\s*(?::|=>)\s*(['"])(.*)\2,\s*$""", gt, re.M):
            found[m.group(1)] = m.group(3)
        for k, v in data.items():
            if k not in found:
                rep.fail(gp, 1, "strings-generated", f"key {k} missing from generated file (stale)")
            elif sorted(set(PH.findall(found[k]))) != sorted(set(PH.findall(v))):
                rep.fail(gp, 1, "strings-placeholder", f"placeholders of {k} differ from strings.ar.json")


CURRENCY_ICONS = ("Receipt", "DollarSign", "CircleDollarSign", "BadgeDollarSign", "BadgeCent", "Euro", "PoundSterling",
                  "SwissFranc", "IndianRupee", "JapaneseYen", "RussianRuble", "TurkishLira", "CircleDollar", "BadgeEuro")
MONEY_SELECTOR = re.compile(r"price|money|amount|\.cost|total", re.I)


def check_web_ui_rules(rep, web, allow):
    """MoneyText is never truncated; no currency-glyph icons (the lucide Receipt carries an S/dollar mark)."""
    for p in list_files(web, {".css", ".jsx", ".js", ".tsx", ".ts"}, ("src",)):
        rel = str(p.relative_to(web)).replace("\\", "/")
        if "/__tests__/" in "/" + rel:
            continue
        text = read_text(p) or ""
        if p.suffix == ".css":
            for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", text):
                sel, body = m.group(1).strip().rsplit("*/", 1)[-1].strip(), m.group(2)
                if MONEY_SELECTOR.search(sel) and re.search(r"text-overflow\s*:\s*ellipsis", body):
                    if not allowed(allow, rel, "money-ellipsis", sel):
                        rep.fail(p, text.count("\n", 0, m.start()) + 1, "money-ellipsis", "a price must never be truncated (no text-overflow: ellipsis)", sel)
        else:
            for m in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*['\"]lucide-react['\"]", text):
                names = [n.strip().split(" as ")[0].strip() for n in m.group(1).split(",")]
                for n in names:
                    if n in CURRENCY_ICONS and not allowed(allow, rel, "currency-icon", n):
                        rep.fail(p, text.count("\n", 0, m.start()) + 1, "currency-icon", f"icon {n} carries a currency glyph; use a neutral icon", n)


def main():
    web, api, app, _rest = parse_roots()
    rep = Report("lint_round_c")
    banned = load_banned(web / "docs/copy/banned_phrases.txt")
    allow = load_allowlist(HERE / "round_c_allowlist.txt")
    allow_base = load_allowlist(HERE / "copy_allowlist.txt")
    for p, rel, _repo in base.targets(web, api, app):
        text = read_text(p)
        if text is None:
            continue
        for line, s in base.extract(p, text, rel):
            if re.match(r"^\[?\^?\[", s) or "[0-9" in s or "\\d" in s or "٠-٩" in s:
                continue
            n = norm(s)
            for rname, pat, msg in banned:
                if pat.search(n) and not allowed(allow, rel, rname, s):
                    rep.fail(p, line, rname, msg, s)
            why = check_orphan(s)
            if why and not allowed(allow, rel, "orphan-period", s):
                rep.fail(p, line, "orphan-period", why, s)
            # '..' and space before ، ؟ are enforced here too (same rule objects as lint_copy_all)
            for rname, pat, level, msg, *_ in base.RULES:
                if rname in ("double-dots", "space-before-punct") and pat.search(s) and not allowed(allow_base, rel, rname, s) and not allowed(allow, rel, rname, s):
                    rep.fail(p, line, rname, msg, s)
        if p.suffix in (".js", ".jsx", ".ts", ".tsx") and ("/Toast" not in rel):
            for m in list(TOAST_CALL.finditer(text)) + list(API_ERROR_CALL.finditer(text)):
                body = m.group(2)
                if not re.search(f"[{AR}]", body):
                    continue
                prob = toast_problem(body)
                line = text.count("\n", 0, m.start()) + 1
                if prob and not allowed(allow, rel, "toast-length", body):
                    rep.fail(p, line, "toast-length", prob, body)
        # a '.' alone on a source line inside JSX text (orphan period after a tag)
        if p.suffix in (".jsx", ".tsx"):
            for i, ln in enumerate(text.splitlines(), 1):
                if ln.strip() == "." and not allowed(allow, rel, "orphan-period", ln):
                    rep.fail(p, i, "orphan-period", "period alone on a JSX line")
    check_web_ui_rules(rep, web, allow)
    check_strings_json(rep, web, banned, allow, api, app)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
