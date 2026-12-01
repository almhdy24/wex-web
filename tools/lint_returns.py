"""Returns-policy lint (stdlib only). Wired into tools/verify_all.sh as step `copy-returns` and into `npm run check:all`.

Owner decision (final, Round C): the shop has NO returns after receipt. The customer inspects the device at pickup or
delivery. A clear technical defect that the device page did not state gets a full immediate refund by transfer to the
paying account; in every other case there is no return and no refund. So no text may promise anything else.

Fails when any policy page, FAQ, string, UI text, listing text or email default (web src, public/policies, docs/copy,
docs/PLAY-LISTING.md, and the api/app sources when those repos are next to this one):
  returns-period      names a time period in days/hours/weeks next to a return/refund term (return window, "within 7 days")
  returns-window      a «خلال N أيام»-style promise (within a period) next to a return/refund term
  returns-restocking  mentions a restocking fee, or any fee/deduction on a return or refund
  returns-accepted    says returns/refunds/exchanges are accepted, allowed or possible (not negated), e.g. after receipt
  returns-note        the shared note product.returnNote is missing from strings, the product page or the checkout review step

Negated clauses are fine ("لا إرجاع بعد الاستلام", "returns are not accepted"). Clauses are split on ، ; and "but".
Usage: python3 tools/lint_returns.py [--web DIR --api DIR --app DIR]
       python3 tools/lint_returns.py --text "SENTENCE"     check one sentence (exit 1 when it contradicts the policy)
Exceptions: tools/returns_allowlist.txt (`path|rule|reason|needle`, reason required).
"""
import json
import pathlib
import re
import sys

from wexcommon import HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text

DIACRITICS = re.compile("[ً-ٰٟـ⁠‌‍]")
LET = "ء-يٱ-ۓ"
NUM = r"(?:[0-9٠-٩]+(?:\s*[-–]\s*[0-9٠-٩]+)?)"
UNIT_AR = r"(?:يوم|أيام|ايام|يوما|ساعة|ساعات|أسبوع|اسبوع|أسابيع|اسابيع|شهر|أشهر|اشهر)"
WORDNUM = r"(?:ثلاثة|ثلاث|أربعة|اربعة|أربع|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثماني|تسعة|تسع|عشرة|عشر|أسبوعين|اسبوعين|يومين|يومان|شهرين)"

RET_AR = re.compile(
    r"(?<![" + LET + r"])(?:[وفبلك]?ال)?(?:إرجاع|ارجاع|استرجاع|استرداد|مرتجع\w*|استبدال|تبديل|إعادة الجهاز|اعادة الجهاز)(?![" + LET + r"])"
    r"|(?<![" + LET + r"])[ينت]?رد\s+(?:(?:إليك|اليك|إليه|اليه|لك|له)\s+)?(?:المبلغ|الثمن|قيمة|المال)")
RET_EN = re.compile(r"\b(?:refund\w*|returned|returns|return (?:window|period|policy|within|after|accepted|allowed|it|the (?:device|item|product|order))|exchange[sd]?|money[- ]back)\b", re.I)
RETURNS_TO = re.compile(r"\breturns to\b", re.I)

PERIOD_AR = re.compile(rf"{NUM}\s*{UNIT_AR}|(?<![{LET}]){WORDNUM}(?:\s+{UNIT_AR})?(?![{LET}])")
PERIOD_EN = re.compile(r"\b(?:\d+|one|two|three|four|five|six|seven|ten|fourteen|thirty)[- ](?:business[- ])?(?:days?|hours?|weeks?|months?)\b", re.I)
WITHIN_AR = re.compile(rf"خلال\s+(?:\S+\s+){{0,2}}?{UNIT_AR}(?![{LET}])")
WITHIN_EN = re.compile(r"\bwithin\b.{0,25}\b(?:days?|hours?|weeks?|months?)\b", re.I)

RESTOCK = re.compile(r"إعادة التخزين|اعادة التخزين|\brestock\w*", re.I)
FEE_AR = re.compile(rf"(?<![{LET}])(?:رسوم|عمولة|ي?خصم|ت?خصم|الخصم|خصم|مصاريف)(?![{LET}])")
FEE_EN = re.compile(r"\b(?:fees?|deduct\w*|charge[sd]?|handling)\b", re.I)

ACCEPT_AR = re.compile(rf"(?<![{LET}])(?:ي|ت|ن)?(?:مكن|حق|قبل|قبل|جوز|سمح)(?:ك|ه|ها)?(?![{LET}])|مقبول\w*|بإمكانك|باستطاعتك|تستطيع|متاح\w*|مسموح\w*|السماح|نسمح|نقبل|تقبل|يقبل|يمكنك|يحق|يجوز")
ACCEPT_EN = re.compile(r"\b(?:can|may|could|able to|eligible)\b.{0,40}\b(?:return\w*|refund\w*|exchange\w*)\b|\b(?:returns?|refunds?|exchanges?)\b.{0,20}\b(?:are|is|will be) (?:accepted|allowed|available|possible|honou?red)\b|\baccept\w*\b.{0,25}\b(?:returns?|refunds?|exchanges?)\b|\b(?:free|easy|hassle[- ]free) returns?\b|\bmoney[- ]back\b", re.I)
NEG = re.compile(rf"(?<![{LET}])(?:و|ف)?(?:لا|لن|ليس|ليست|دون|بدون|بلا|غير|عدم)(?![{LET}])|\b(?:no|not|never|cannot|can't|without|nor|neither|n't)\b|n't\b", re.I)
SPLIT_SENT = re.compile(r"(?<=[.!؟?؛])\s+")
SPLIT_CLAUSE = re.compile(r"[،,;؛]|\bbut\b|\bhowever\b|لكن", re.I)

NOTE_KEY = "product.returnNote"
# surfaces that must show the shared note (checked only when the file exists)
NOTE_FILES = ["src/pages/store/ProductDetailPage.jsx", "src/pages/store/CheckoutPage.jsx"]


def norm(s):
    return re.sub(r"\s+", " ", DIACRITICS.sub("", s))


def has_return_term(c):
    if RET_AR.search(c):
        return True
    return bool(RET_EN.search(RETURNS_TO.sub("", c)))


def check_sentence(text):
    """Returns a list of (rule, message) for one piece of text."""
    out = []
    t = norm(text)
    for sent in SPLIT_SENT.split(t):
        if re.search(r"[؟?][\s\"',}\]]*$", sent):
            continue  # a question asks, it promises nothing
        for clause in SPLIT_CLAUSE.split(sent):
            if RESTOCK.search(clause) and not NEG.search(clause):
                out.append(("returns-restocking", "restocking fee (the policy refunds the full amount, no fees)"))
            if not has_return_term(clause):
                continue
            negated = bool(NEG.search(clause))
            if (PERIOD_AR.search(clause) or PERIOD_EN.search(clause)) and not (negated and not (re.search(NUM, clause))):
                out.append(("returns-period", "return/refund text names a period (the policy has no day-based window)"))
            elif (WITHIN_AR.search(clause) or WITHIN_EN.search(clause)) and not negated:
                out.append(("returns-window", "return/refund promised 'within' a period (the policy has no period)"))
            if RESTOCK.search(clause) or (not negated and (FEE_AR.search(clause) or FEE_EN.search(clause))):
                out.append(("returns-restocking", "fee, deduction or restocking charge on a return/refund (the policy refunds the full amount)"))
            if not negated and (ACCEPT_AR.search(clause) or ACCEPT_EN.search(clause)):
                out.append(("returns-accepted", "says returns/refunds/exchanges are accepted or possible (the policy: no returns after receipt)"))
    seen, uniq = set(), []
    for r in out:
        if r[0] not in seen:
            seen.add(r[0])
            uniq.append(r)
    return uniq


SKIP_DIRS = ("src/__tests__/", "src/test/", "tests/")
SKIP_FILES = ("src/content/policies/evidence.json", "src/content/policies/meta.json", "src/strings.g.js")


def web_files(web):
    roots = ["src", "public", "index.html", "docs/copy", "docs/PLAY-LISTING.md", "docs/PLAY-CONSOLE-ANSWERS.md", "docs/play"]
    files = list_files(web, exts={".js", ".jsx", ".json", ".md", ".html", ".xml", ".webmanifest", ".txt"}, only=roots)
    out = []
    for p in files:
        rel = p.relative_to(web).as_posix()
        if rel.startswith(SKIP_DIRS) or rel in SKIP_FILES or rel.endswith("plural_table.json"):
            continue
        out.append(p)
    return out


def other_files(root, sub, exts):
    return list_files(root, exts=exts, only=[sub]) if pathlib.Path(root, sub).exists() else []


COMMENT = re.compile(r"^\s*(?://|/\*|\*|#|<!--)")
CODE_EXT = {".js", ".jsx", ".php", ".dart"}


def lint_file(rep, p, rel, allow):
    text = read_text(p)
    if text is None:
        return
    for i, ln in enumerate(text.splitlines(), 1):
        if p.suffix in CODE_EXT and COMMENT.match(ln):
            continue  # code comments are not copy
        if not ln.strip() or not (re.search(f"[{LET}]", ln) or RET_EN.search(ln)):
            continue
        for rule, msg in check_sentence(ln):
            if not allowed(allow, rel, rule, ln):
                rep.fail(p, i, rule, msg, ln)


def check_note(rep, web):
    strings = web / "docs/copy/strings.ar.json"
    if strings.exists():
        try:
            data = json.loads(strings.read_text(encoding="utf-8"))
        except ValueError:
            data = {}
        v = data.get(NOTE_KEY)
        if not v or "لا إرجاع بعد الاستلام" not in v:
            rep.fail(strings, 1, "returns-note", f"{NOTE_KEY} missing or no longer says there are no returns after receipt")
    for rel in NOTE_FILES:
        f = web / rel
        if f.exists() and NOTE_KEY not in (read_text(f) or ""):
            rep.fail(f, 1, "returns-note", f"{rel} does not show {NOTE_KEY}")
    for slug, token in (("src/content/policies/returns.json", "{{return_window}}"), ("src/content/policies/faq.json", "{{return_window}}")):
        f = web / slug
        if f.exists() and token not in (read_text(f) or ""):
            rep.fail(f, 1, "returns-note", f"{slug} must state the owner policy through {token}")


def main():
    argv = sys.argv[1:]
    if "--text" in argv:
        i = argv.index("--text")
        hits = check_sentence(argv[i + 1])
        for rule, msg in hits:
            print(f"FAIL --text:1: [{rule}] {msg}: {argv[i + 1][:110]}")
        print(f"lint_returns: {len(hits)} fail")
        return 1 if hits else 0
    web, api, app, _ = parse_roots(argv)
    rep = Report("lint_returns")
    allow = load_allowlist(HERE / "returns_allowlist.txt")
    for p in web_files(web):
        lint_file(rep, p, p.relative_to(web).as_posix(), allow)
    for p in other_files(api, "app", {".php"}) + other_files(app, "lib", {".dart"}):
        root = api if str(p).startswith(str(api)) else app
        lint_file(rep, p, p.relative_to(root).as_posix(), allow)
    check_note(rep, web)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
