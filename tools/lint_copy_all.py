"""Arabic copy linter over EVERY surface (rule e), stdlib only. Complements wex-app/tools/lint_copy.py.

Surfaces: web+admin src (JS/JSX/TS strings + JSX text), index.html + public/*.html + manifests, app lib/**/*.dart, api app/** strings, app/Language/**, app/Views/** text.
Rules (FAIL unless noted): space before ، ؟ . ! : ؛ | Latin ? , ; next to Arabic | '!' | double space | '..' |
tatweel | Arabic-Indic digits | emoji | no space after ، ؟ ؛ | glossary fail list (docs/copy-glossary.json) |
three dots (WARN) | glossary warn list (WARN, context dependent).
The word 'ضمان' is a WARN everywhere; inside policy/listing files it FAILS when tools/copy_flags.json has
{"warranty_word": "fail"} (owner decision pending: warn for now).
Allowlist: tools/copy_allowlist.txt (`path-substring|rule|reason|text-needle`).
Usage: python3 tools/lint_copy_all.py [--web DIR --api DIR --app DIR] [--glossary FILE]
"""
import json
import pathlib
import re
import sys

from wexcommon import AR, EMOJI_RE, HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text

HAS_AR = re.compile(f"[{AR}]")
PASSIVE_START = re.compile(f"^\\s*[\u0648\u0641]?(?:\u064a\u062a\u0645|\u062a\u0645)(?![{AR}])(?!\\s+(?:\u0627\u0644\u062a\u0623\u0643\u064a\u062f|\u0627\u0644\u062a\u0633\u0644\u064a\u0645)(?![{AR}]))")
_PL = (
    "(?<!\u0645\u0646 )\u0646\u062d\u0646|\u0644\u062f\u064a\u0646\u0627|\u0639\u0646\u062f\u0646\u0627|\u0646\u0639\u0631\u0636|\u0646\u0639\u0627\u0648\u062f|\u0646\u062d\u0645\u0651\u0644|\u0646\u062d\u0645\u0644|\u0646\u0639\u064a\u062f|\u0646\u0648\u0627\u0635\u0644|"
    "\u0646\u0646\u0635\u062d|\u0646\u0648\u0635\u064a|\u0646\u0642\u062f\u0651\u0645|\u0646\u0642\u062f\u0645|\u0646\u0648\u0641\u0651\u0631|\u0646\u0648\u0641\u0631|\u0646\u0636\u0645\u0646|\u0646\u062d\u062a\u0641\u0638|\u0646\u0631\u0633\u0644|"
    "\u0646\u062a\u0648\u0627\u0635\u0644|\u0646\u0633\u062a\u0642\u0628\u0644|\u0646\u062d\u0631\u0635|\u0646\u0633\u0639\u0649|\u0646\u0624\u0643\u062f|\u0646\u0628\u062d\u062b|\u0646\u062a\u0623\u0643\u062f|\u0646\u0631\u0627\u062c\u0639|\u0646\u062a\u062d\u0642\u0642|"
    "\u0646\u0623\u0633\u0641|\u0646\u0639\u062a\u0630\u0631|\u0646\u0634\u0643\u0631\u0643|\u0646\u0631\u062d\u0628|\u064a\u0633\u0639\u062f\u0646\u0627|\u0646\u0633\u0627\u0639\u062f\u0643|\u0646\u062e\u0628\u0631\u0643|\u0646\u0628\u0644\u063a\u0643|\u0646\u0628\u0630\u0644|"
    "\u0644\u0645 \u0646\u062c\u062f|\u0648\u062c\u062f\u0646\u0627|\u0623\u062e\u0628\u0631\u0646\u0627|\u0623\u062e\u0628\u0631\u0648\u0646\u0627|\u0625\u0644\u064a\u0646\u0627|\u0639\u0644\u064a\u0646\u0627|\u0644\u0646\u0627|"
    "\u0641\u0631\u064a\u0642\u0646\u0627|\u0645\u062a\u062c\u0631\u0646\u0627|\u062e\u062f\u0645\u0627\u062a\u0646\u0627|\u0623\u062c\u0647\u0632\u062a\u0646\u0627|\u0623\u0633\u0639\u0627\u0631\u0646\u0627|"
    "\u0633\u0646\u0624\u0643\u062f|\u0633\u0646\u0639\u0631\u0636|\u0633\u0646\u0639\u064a\u062f|\u0633\u0646\u062a\u0648\u0627\u0635\u0644|\u0633\u0646\u0642\u0648\u0645|\u0633\u0646\u0631\u0633\u0644|\u0633\u0646\u0628\u0644\u063a\u0643|\u0633\u0646\u0639\u0644\u0645\u0643|\u0633\u0646\u0639\u0644\u0645|"
    "(?<!\u062a\u0648\u0627\u0635\u0644 )\u0645\u0639\u0646\u0627|(?<!\u0627\u062a\u0635\u0644 )\u0628\u0646\u0627|\u0631\u0627\u0633\u0644\u0646\u0627(?! \u0639\u0644\u0649 \u0648\u0627\u062a\u0633\u0627\u0628)|\u0645\u0646\u0627"
)
PLURAL_VOICE = re.compile(f"(?<![{AR}])[\u0648\u0641]?(?:{_PL})(?![{AR}])")
RULES = [
    ("space-before-punct", re.compile(f"(?<=[{AR}\\d]) +[،؟!:؛]"), "FAIL", "space before ، ؟ ! : ؛"),
    ("space-before-dot", re.compile(f"(?<=[{AR}]) +\\.(?![\\w.])"), "FAIL", "space before a full stop"),
    ("latin-punct", re.compile(f"[{AR}][?,;]|[?,;](?=[{AR}])"), "FAIL", "Latin ? , ; next to Arabic letters (use ؟ ، ؛)"),
    ("exclamation", re.compile("!"), "FAIL", "exclamation mark"),
    ("double-space", re.compile("  +"), "FAIL", "double space"),
    ("double-dots", re.compile(r"(?<!\.)\.\.(?!\.)"), "FAIL", "'..'"),
    ("tatweel", re.compile(f"(?<=[{AR}])ـ(?=[{AR}])|ـ{{2,}}"), "FAIL", "tatweel inside a word"),
    ("tatweel-prefix", re.compile(f"ـ(?![{AR}])"), "WARN", "tatweel joining a prefix (بـ لـ) to a non-Arabic token; check it is intended"),
    ("arabic-digits", re.compile("[٠-٩۰-۹]"), "FAIL", "Arabic-Indic digits (use Western 0-9)"),
    ("emoji", EMOJI_RE, "FAIL", "emoji"),
    ("no-space-after-punct", re.compile(f"[،؟؛](?=[{AR}A-Za-z0-9])"), "FAIL", "missing space after ، ؟ ؛"),
    ("alan-typo", re.compile(f"(?<![{AR}])\u0627\u0644\u0627\u0646(?![{AR}])"), "FAIL", "\u0627\u0644\u0627\u0646 -> \u0627\u0644\u0622\u0646 (missing madda; the standalone word only)"),
    ("stiff-yarja", re.compile(f"(?<![{AR}])\u064a\u0631\u062c\u0649(?![{AR}])"), "FAIL", "stiff «\u064a\u0631\u062c\u0649»: write the imperative directly (e.g. «\u0627\u0646\u062a\u0638\u0631»)"),
    ("stiff-naqoom", re.compile(f"(?<![{AR}])[\u0648\u0641]?\u0646\u0642\u0648\u0645(?![{AR}])"), "FAIL", "stiff «\u0646\u0642\u0648\u0645 \u0628\u0640» (and first-person plural): use the plain verb"),
    ("stiff-qum-bi", re.compile(f"\u0645\u0646 \u0641\u0636\u0644\u0643 \u0642\u0645 \u0628"), "FAIL", "stiff «\u0645\u0646 \u0641\u0636\u0644\u0643 \u0642\u0645 \u0628\u0640»: use the imperative"),
    ("passive-start", PASSIVE_START, "FAIL", "string starts with a passive «\u064a\u062a\u0645/\u062a\u0645» (only the status names «\u062a\u0645 \u0627\u0644\u062a\u0623\u0643\u064a\u062f» and «\u062a\u0645 \u0627\u0644\u062a\u0633\u0644\u064a\u0645» are allowed): name the doer or the result"),
    ("plural-voice", PLURAL_VOICE, "FAIL", "first-person plural voice (we/our): speak to the customer in the imperative; fixed phrases allowed: «\u062a\u0648\u0627\u0635\u0644 \u0645\u0639\u0646\u0627», «\u0627\u062a\u0635\u0644 \u0628\u0646\u0627», «\u0631\u0627\u0633\u0644\u0646\u0627 \u0639\u0644\u0649 \u0648\u0627\u062a\u0633\u0627\u0628»"),
    ("typo-lakin", re.compile(f"(?<![{AR}])[\u0648\u0641]?\u0644\u0627\u0643\u0646(?![{AR}])"), "FAIL", "\u0644\u0627\u0643\u0646 -> \u0644\u0643\u0646"),
    ("typo-hatha", re.compile(f"(?<![{AR}])[\u0648\u0641]?\u0647\u0627\u0630(?:\u0627|\u0647|\u064a)(?![{AR}])"), "FAIL", "\u0647\u0627\u0630\u0627 -> \u0647\u0630\u0627 (\u0647\u0627\u0630\u0647 -> \u0647\u0630\u0647)"),
    ("ellipsis", re.compile(r"\.\.\."), "WARN", "three dots (only allowed in «جارٍ ...» and helper fields)"),
]


# ------------------------------------------------------------------ lexers

def lex(text, lang):
    """Returns (strings, masked). strings = [(line, content)] of string literals (comments skipped);
    masked = source with comments and string contents blanked (newlines kept) for JSX-text scanning."""
    out = []
    masked = []
    i, n, line = 0, len(text), 1
    dart = lang == "dart"
    php = lang == "php"
    while i < n:
        c = text[i]
        nx = text[i + 1] if i + 1 < n else ""
        if c == "\n":
            line += 1
            masked.append(c)
            i += 1
        elif c == "/" and nx == "/" or (php and c == "#" and nx != "["):
            j = text.find("\n", i)
            j = n if j < 0 else j
            masked.append(" " * (j - i))
            i = j
        elif c == "/" and nx == "*":
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            seg = text[i:j]
            masked.append(re.sub(r"[^\n]", " ", seg))
            line += seg.count("\n")
            i = j
        elif c in "'\"`":
            raw = dart and i > 0 and text[i - 1] == "r"
            triple = dart and text[i:i + 3] in ("'''", '"""')
            q = text[i:i + 3] if triple else c
            j = i + len(q)
            start_line = line
            while j < n:
                d = text[j]
                if d == "\\" and not raw:
                    j += 2
                    continue
                if text.startswith(q, j):
                    break
                if d == "\n" and q in ("'", '"'):
                    j = -1
                    break
                j += 1
            if j < 0 or j >= n:
                masked.append(c)
                i += 1
                continue
            body = text[i + len(q):j]
            out.append((start_line, c, body))
            seg = text[i:j + len(q)]
            masked.append(re.sub(r"[^\n]", " ", seg))
            line += seg.count("\n")
            i = j + len(q)
        else:
            masked.append(c)
            i += 1
    return out, "".join(masked)


def clean_js(s, quote):
    s = re.sub(r"\$\{[^}]*\}", "X", s) if quote in ("`", "'", '"') else s
    s = re.sub(r"\\u\{?([0-9a-fA-F]{4,6})\}?", lambda m: chr(int(m.group(1), 16)), s)
    s = re.sub(r"\\(['\"`\\])", r"\1", s)
    s = s.replace("\\n", " ").replace("\\t", " ")
    return re.sub(r"\s*\n\s*", " ", s)


def clean_dart(s):
    s = re.sub(r"\$\{[^}]*\}", "X", s)
    s = re.sub(r"\$[A-Za-z_]\w*", "X", s)
    s = re.sub(r"\\(['\"\\$])", r"\1", s)
    return re.sub(r"\\u\{?([0-9a-fA-F]{4,6})\}?", lambda m: chr(int(m.group(1), 16)), s).replace("\\n", " ")


def clean_php(s, quote):
    if quote == '"':
        s = re.sub(r"\{\$[^}]*\}", "X", s)
        s = re.sub(r"\$[A-Za-z_]\w*(?:->\w+|\[[^\]]*\])*", "X", s)
    s = re.sub(r"\\(['\"\\$])", r"\1", s)
    return s.replace("\\n", " ")


JSX_TEXT = re.compile(r"(?<![=\-])>([^<>{}]*[%s][^<>{}]*)<(?=[/A-Za-z>])" % AR)


def html_texts(text):
    """Visible text + translatable attributes of an HTML/PHP template: [(line, text)]."""
    t = re.sub(r"<\?(?:php|=).*?\?>", lambda m: "X" if "\n" not in m.group(0) else "X" + "\n" * m.group(0).count("\n"), text, flags=re.S)
    t = re.sub(r"<(script|style)\b.*?</\1>", lambda m: "\n" * m.group(0).count("\n"), t, flags=re.S | re.I)
    t = re.sub(r"<!--.*?-->", lambda m: "\n" * m.group(0).count("\n"), t, flags=re.S)
    res = []
    for m in re.finditer(r"(?:alt|title|placeholder|aria-label|content|value)=\"([^\"]*[%s][^\"]*)\"" % AR, t):
        res.append((t.count("\n", 0, m.start()) + 1, m.group(1)))
    for m in re.finditer(r">([^<>]*[%s][^<>]*)<" % AR, t):
        res.append((t.count("\n", 0, m.start()) + 1 + m.group(1)[:m.group(1).find(next(c for c in m.group(1) if HAS_AR.match(c)))].count("\n"), re.sub(r"\s*\n\s*", " ", m.group(1))))
    # text before the first tag / after the last tag of a fragment
    return res


def json_strings(text):
    try:
        data = json.loads(text)
    except Exception:
        return []
    res, cur = [], 0

    def walk(v):
        nonlocal cur
        if isinstance(v, str):
            if HAS_AR.search(v):
                needle = json.dumps(v, ensure_ascii=False)
                pos = text.find(needle, cur)
                if pos < 0:
                    needle = json.dumps(v, ensure_ascii=True)
                    pos = text.find(needle, cur)
                if pos >= 0:
                    cur = pos + len(needle)
                    res.append((text.count("\n", 0, pos) + 1, v))
                else:
                    res.append((1, v))
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, dict):
            for k, x in v.items():
                walk(x)

    walk(data)
    return res


def extract(p, text, rel):
    """Yield (line, string) candidates for the file type."""
    ext = p.suffix.lower()
    if ext in (".json", ".webmanifest"):
        yield from json_strings(text)
    elif ext == ".html" or (ext == ".php" and "/Views/" in rel):
        yield from html_texts(text)
        if ext == ".php":
            strs, _ = lex(re.sub(r"\?>.*?<\?(?:php)?", " ", text, flags=re.S), "php")
            for line, q, body in strs:
                if HAS_AR.search(body):
                    yield line, clean_php(body, q)
    elif ext == ".dart":
        strs, _ = lex(text, "dart")
        for line, q, body in strs:
            if HAS_AR.search(body):
                yield line, clean_dart(body)
    elif ext == ".php":
        strs, _ = lex(text, "php")
        for line, q, body in strs:
            if HAS_AR.search(body):
                yield line, clean_php(body, q)
    elif ext in (".js", ".jsx", ".ts", ".tsx", ".mjs"):
        strs, masked = lex(text, "js")
        for line, q, body in strs:
            if HAS_AR.search(body):
                yield line, clean_js(body, q)
        if ext in (".jsx", ".tsx", ".js"):
            for m in JSX_TEXT.finditer(masked):
                seg = m.group(1)
                first = HAS_AR.search(seg).start()
                yield masked.count("\n", 0, m.start() + 1) + 1 + seg[:first].count("\n"), re.sub(r"\s*\n\s*", " ", seg)


def load_glossary(path):
    g = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    out = []
    for level, key in (("FAIL", "fail"), ("WARN", "warn")):
        for e in g.get(key, []):
            if e.get("bad") and e.get("good") != "":
                pat = re.compile(f"(?<![{AR}]){re.escape(e['bad'])}(?![{AR}])")
                out.append((f"glossary:{e['bad']}", pat, level, f"{e['bad']} -> {e['good']}" + (f" ({e['note']})" if e.get("note") else ""), e["bad"]))
    return out


def targets(web, api, app):
    res = []
    if web.exists():
        for p in list_files(web, {".js", ".jsx", ".ts", ".tsx", ".mjs", ".html", ".json", ".webmanifest"}, ("src", "index.html", "public")):
            rel = str(p.relative_to(web)).replace("\\", "/")
            if "/__tests__/" in "/" + rel or re.search(r"\.(test|spec)\.", rel) or rel.endswith(("package-lock.json",)):
                continue
            if rel.startswith("public/") and p.suffix == ".json":
                continue
            res.append((p, rel, "web"))
        shared = web / "docs/copy/strings.ar.json"
        if shared.exists():
            res.append((shared, "docs/copy/strings.ar.json", "web"))
    if app.exists():
        for p in list_files(app, {".dart"}, ("lib",)):
            if p.name.endswith(".g.dart"):
                continue
            res.append((p, str(p.relative_to(app)).replace("\\", "/"), "app"))
    if api.exists():
        for p in list_files(api, {".php"}, ("app",)):
            rel = str(p.relative_to(api)).replace("\\", "/")
            if "app/Commands/" in rel or re.search(r"Migrations/2026-11-(1\d|2[0-7])-", rel) or "/ThirdParty/" in rel:
                continue
            res.append((p, rel, "api"))
    return res


def is_policy_or_listing(rel):
    return "PLAY-LISTING" in rel or "listing" in rel.lower().split("/")[-1]


def main():
    web, api, app, rest = parse_roots()
    gloss = HERE.parent / "docs/copy-glossary.json"
    if "--glossary" in rest:
        gloss = pathlib.Path(rest[rest.index("--glossary") + 1])
    if not gloss.exists():
        gloss = web / "docs/copy-glossary.json"
    rep = Report("lint_copy_all")
    allow = load_allowlist(HERE / "copy_allowlist.txt") + load_allowlist(HERE / "copy_passive_baseline.txt")
    flags = {}
    fp = HERE / "copy_flags.json"
    if fp.exists():
        flags = json.loads(fp.read_text(encoding="utf-8"))
    warranty_fail = flags.get("warranty_word") == "fail"
    grules = load_glossary(gloss)
    files = targets(web, api, app)
    # listing docs: only the warranty word is checked there (docs allow Arabic-Indic digits etc.)
    listing = [p for p in (web / "docs").glob("PLAY-LISTING*.md")] if (web / "docs").exists() else []
    for p, rel, _repo in files:
        text = read_text(p)
        if text is None:
            continue
        for line, s in extract(p, text, rel):
            s0 = s
            if re.match(r"^\[?\^?\[", s) or "[0-9" in s or "\\d" in s or "٠-٩" in s:
                continue
            ellipsis_ok = bool(re.match(r"^\s*جار[يٍ](?![ء-ي]).*\.\.\.\s*(?:\{\w+\}%?)?\s*$", s))
            for name, pat, level, msg, *_ in RULES + [g[:4] for g in grules]:
                m = pat.search(s)
                if not m:
                    continue
                lvl = level
                if name == "ellipsis" and ellipsis_ok:
                    continue
                if name == "arabic-digits" and not re.search("[ء-ي]", s):
                    continue  # digit conversion tables / regexes: no Arabic letters, not UI text
                if name == "glossary:ضمان" and is_policy_or_listing(rel) and warranty_fail:
                    lvl = "FAIL"
                if allowed(allow, rel, name, s0):
                    continue
                (rep.fail if lvl == "FAIL" else rep.warn)(p, line, name, msg, s0)
    for p in listing:
        t = read_text(p) or ""
        for n, ln in enumerate(t.split("\n"), 1):
            if re.search(f"(?<![{AR}])ضمان(?![{AR}])", ln):
                (rep.fail if warranty_fail else rep.warn)(p, n, "glossary:ضمان", "ضمان -> الدعم بعد البيع (owner decision pending)", ln)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
