"""Flutter rules that tools/verify_ui.sh (in wex-app) does not cover. Run by tools/verify_all.sh after verify_ui.

  dynamic         `dynamic` outside the JSON idiom Map<String, dynamic> anywhere in lib/
  scaffold-field  a Scaffold/AppScaffold whose body holds a TextField/TextFormField with no scroll view
                  ancestor (heuristic: balanced-paren scan of the scaffold call; if the field lives in another
                  widget of the same file the file must contain a scroll view). Hits need manual review;
                  confirmed false positives go to tools/flutter_allowlist.txt with a reason.

Usage: python3 tools/flutter_rules.py [--app DIR]
"""
import pathlib
import re
import sys

from wexcommon import HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text

SCROLL = re.compile(r"\b(ListView|CustomScrollView|SingleChildScrollView|GridView|FormScroll|NestedScrollView|"
                    r"DraggableScrollableSheet|SliverList|SliverGrid|AppScrollBody)\b")
FIELD = re.compile(r"\b(TextField|TextFormField|CupertinoTextField|AppTextField)\s*\(")
SCAFFOLD = re.compile(r"\b(?:App)?Scaffold\s*\(")
DYN = re.compile(r"\bdynamic\b")
JSON_MAP = re.compile(r"(?:Map)?<String,\s*dynamic>")


def balanced(text, open_idx):
    """text[open_idx] == '(' -> index after matching ')', ignoring parens inside simple string literals."""
    depth = 0
    i = open_idx
    n = len(text)
    q = None
    while i < n:
        c = text[i]
        if q:
            if c == "\\":
                i += 1
            elif c == q:
                q = None
        elif c in "'\"":
            q = c
        elif c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return n


def main():
    _, _, app, _ = parse_roots()
    rep = Report("flutter_rules")
    allow = load_allowlist(HERE / "flutter_allowlist.txt")
    lib = app / "lib"
    if not lib.exists():
        print(f"FAIL {lib} missing")
        return 2
    for p in list_files(app, {".dart"}, ("lib",)):
        t = read_text(p)
        if t is None:
            continue
        lines = t.split("\n")
        for i, ln in enumerate(lines, 1):
            code = ln.split("//")[0]
            if DYN.search(JSON_MAP.sub("", code)) and not allowed(allow, p, "dynamic", ln):
                rep.fail(p, i, "dynamic", "dynamic type (use Object? or a typed model; Map<String, dynamic> JSON is fine)", ln)
        if not FIELD.search(t):
            continue
        whole_has_scroll = bool(SCROLL.search(t))
        hit_in_scaffold = False
        for m in SCAFFOLD.finditer(t):
            end = balanced(t, m.end() - 1)
            body = t[m.start():end]
            line = t.count("\n", 0, m.start()) + 1
            if FIELD.search(body):
                hit_in_scaffold = True
                if not SCROLL.search(body) and not allowed(allow, p, "scaffold-field", lines[line - 1]):
                    rep.fail(p, line, "scaffold-field", "Scaffold body has a text field but no scroll view ancestor (keyboard will cover it)", lines[line - 1])
        if not hit_in_scaffold and SCAFFOLD.search(t) and not whole_has_scroll and not allowed(allow, p, "scaffold-field"):
            m = SCAFFOLD.search(t)
            line = t.count("\n", 0, m.start()) + 1
            rep.fail(p, line, "scaffold-field", "file builds a Scaffold and a text field but contains no scroll view (review)", lines[line - 1])
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
