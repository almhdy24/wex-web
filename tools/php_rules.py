"""PHP rules for wex-api (rule d). Read-only on the API repo.

  lint          php -l on every PHP file in app/ tests/ tools/ public/ scripts/ (one process per file)
  strict-types  declare(strict_types=1) in every .php file ADDED on this branch (git diff --diff-filter=A against
                the merge-base with origin/stabilize; --added FILE gives an explicit list when there is no .git)
  debug-call    var_dump / dd( / print_r( (without return flag) / var_export( echo / die( in app/ and tools/
  raw-query     heuristic: SQL text built with concatenation or interpolation instead of bindings
  route-auth    every route in app/Config/Routes.php is under an `auth` filter or listed in tools/public_routes.txt
                (lines `METHOD path|reason`); stale list entries fail too

Allowlist for raw-query/debug hits: tools/php_allowlist.txt (`path|rule|reason|needle`).
Env: WEX_PHP_ONLY=lint,strict,debug,query,routes  WEX_PHP_ADDED=file  WEX_PHP_LINT_PATHS=app/Libraries,tests (used by meta_verify_all.py)
Usage: python3 tools/php_rules.py [--api DIR] [--added FILE] [--only lint,strict,debug,query,routes] [--no-lint]
"""
import os
import pathlib
import re
import subprocess
import sys

from wexcommon import HERE, Report, allowed, list_files, load_allowlist, parse_roots, read_text

LINT_DIRS = ("app", "tests", "tools", "public", "scripts")
# Templates / language arrays are exempt from the strict_types requirement (HTML or plain data returns).
STRICT_EXEMPT = ("app/Views/", "app/Language/", "app/Config/", "app/Database/Migrations/", "public/index.php", "preload.php")

# ------------------------------------------------------------------ routes

def parse_routes(path):
    """Returns [(verbs, fullpath, filters:set, lineno)] honouring group prefixes and group/route filters."""
    lines = path.read_text(encoding="utf-8").split("\n")
    stack = []  # (prefix, filters, depth_before)
    depth = 0
    out = []
    unparsed = []
    for i, raw in enumerate(lines, 1):
        code = re.sub(r"^\s*//.*$", "", raw)
        code = re.sub(r"\s//\s.*$", "", code)
        m = re.search(r"\$routes->group\(\s*'([^']*)'(?:\s*,\s*(\[.*\]))?\s*,\s*static function", code)
        if m:
            filt = set(parse_filters(m.group(2) or ""))
            stack.append((m.group(1), filt, depth))
        else:
            m = re.search(r"\$routes->(get|post|put|patch|delete|options|head|match|add|resource|presenter|cli)\(\s*(.*)$", code)
            if m:
                verb, rest = m.group(1), m.group(2)
                if verb == "match":
                    mm = re.match(r"\[([^\]]*)\]\s*,\s*'([^']*)'(.*)$", rest)
                    if mm:
                        verbs = [v.strip(" '\"").upper() for v in mm.group(1).split(",")]
                        pth, tail = mm.group(2), mm.group(3)
                    else:
                        unparsed.append((i, raw)); verbs = []; pth = tail = ""
                elif verb in ("get", "post", "put", "patch", "delete", "options", "head"):
                    mm = re.match(r"'([^']*)'(.*)$", rest)
                    if mm:
                        verbs, pth, tail = [verb.upper()], mm.group(1), mm.group(2)
                    else:
                        unparsed.append((i, raw)); verbs = []; pth = tail = ""
                else:
                    unparsed.append((i, raw)); verbs = []; pth = tail = ""
                if verbs:
                    rf = set(parse_filters(tail))
                    gf = set()
                    for _p, f, _d in stack:
                        gf |= f
                    prefix = "/".join(s[0].strip("/") for s in stack if s[0].strip("/"))
                    full = (prefix + "/" if prefix else "") + pth.strip("/")
                    out.append((verbs, full.strip("/") or "/", gf | rf, i))
        depth += code.count("{") - code.count("}")
        while stack and depth <= stack[-1][2]:
            stack.pop()
    return out, unparsed


def parse_filters(text):
    m = re.search(r"'filter'\s*=>\s*(\[[^\]]*\]|'[^']*')", text)
    if not m:
        return []
    return re.findall(r"'([^']+)'", m.group(1))


def route_rules(rep, api):
    rp = api / "app/Config/Routes.php"
    if not rp.exists():
        rep.fail(rp, 1, "route-auth", "Routes.php missing")
        return
    pub_path = HERE / "public_routes.txt"
    public = {}
    if pub_path.exists():
        for n, ln in enumerate(pub_path.read_text(encoding="utf-8").split("\n"), 1):
            if not ln.strip() or ln.startswith("#"):
                continue
            key, _, reason = ln.partition("|")
            if not reason.strip():
                rep.fail(pub_path, n, "route-auth", "public route entry without a reason", ln)
            public[" ".join(key.split())] = n
    routes, unparsed = parse_routes(rp)
    for i, raw in unparsed:
        rep.fail(rp, i, "route-auth", "route registration form not understood by the checker (add support or use get/post/match)", raw)
    seen = set()
    for verbs, full, filters, line in routes:
        has_auth = any(f == "auth" or f.startswith("auth:") for f in filters)
        for v in verbs:
            key = f"{v} {full}"
            seen.add(key)
            if not has_auth and key not in public:
                rep.fail(rp, line, "route-auth", f"route without an auth filter and not in tools/public_routes.txt: {key}")
            if has_auth and key in public:
                rep.fail(pub_path, public[key], "route-auth", f"stale public entry (route now has an auth filter): {key}")
    for key, n in public.items():
        if key not in seen:
            rep.fail(pub_path, n, "route-auth", f"stale public entry (route no longer exists): {key}")


# ------------------------------------------------------------------ added files

def added_files(api, explicit):
    if explicit:
        return [pathlib.Path(x.strip()) if os.path.isabs(x.strip()) else api / x.strip()
                for x in pathlib.Path(explicit).read_text(encoding="utf-8").split("\n") if x.strip()]
    if not (api / ".git").exists():
        return None
    base = None
    for ref in ("origin/feat/navy-v3", "origin/stabilize", "stabilize", "origin/main", "main"):
        r = subprocess.run(["git", "-C", str(api), "merge-base", "HEAD", ref], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            base = r.stdout.strip()
            break
    if not base:
        return None
    r = subprocess.run(["git", "-C", str(api), "diff", "--name-status", "--diff-filter=A", base, "HEAD"], capture_output=True, text=True)
    files = [api / ln.split("\t", 1)[1] for ln in r.stdout.split("\n") if ln.startswith("A\t")]
    # also files added in the working tree but not committed yet
    r = subprocess.run(["git", "-C", str(api), "ls-files", "--others", "--exclude-standard"], capture_output=True, text=True)
    files += [api / x for x in r.stdout.split("\n") if x]
    return files


# ------------------------------------------------------------------ main

DEBUG = [
    (re.compile(r"(?<![\w>:$])var_dump\s*\("), "var_dump"),
    (re.compile(r"(?<![\w>:$])dd\s*\("), "dd()"),
    (re.compile(r"(?<![\w>:$])print_r\s*\((?![^;]*,\s*true\s*\))"), "print_r (without return flag)"),
    (re.compile(r"(?<![\w>:$])var_export\s*\((?![^;]*,\s*true\s*\))"), "var_export (without return flag)"),
    (re.compile(r"(?<![\w>:$])die\s*\(\s*['\"]"), "die() with a message"),
]
SQL_WORD = re.compile(r"\b(select\s.+?\sfrom|insert\s+into|update\s+[`\w.]+\s+set|delete\s+from)\b", re.I)
CONCAT_VAR = re.compile(r"""['"]\s*\.\s*\$|\$\w[\w\[\]'>-]*\s*\.\s*['"]|"[^"]*(?<!\\)\$\w|"[^"]*\{\$""")
RAW_CALL = re.compile(r"->(?:query|simpleQuery|whereRaw|orWhereRaw|havingRaw|orderByRaw)\s*\(\s*(?:\$|['\"][^'\"]*['\"]\s*\.)")
WHERE_CONCAT = re.compile(r"->(?:where|orWhere|having|like|orLike|join|orderBy|groupBy|select)\s*\(\s*(?:'[^']*'|\"[^\"]*\")\s*\.\s*\$|->(?:where|orWhere|having)\s*\(\s*\"[^\"]*\$")


def lint_files(rep, api, files):
    php = "php"
    for p in files:
        r = subprocess.run([php, "-l", str(p)], capture_output=True, text=True)
        if r.returncode != 0:
            msg = (r.stdout + r.stderr).strip().split("\n")[0]
            m = re.search(r"on line (\d+)", msg)
            rep.fail(p, int(m.group(1)) if m else 1, "lint", msg[:160])


def main():
    argv = sys.argv[1:]
    _, api, _, rest = parse_roots(argv)
    only = set(os.environ["WEX_PHP_ONLY"].split(",")) if os.environ.get("WEX_PHP_ONLY") else None
    added = os.environ.get("WEX_PHP_ADDED") or None
    no_lint = False
    i = 0
    while i < len(rest):
        if rest[i] == "--only":
            only = set(rest[i + 1].split(",")); i += 2
        elif rest[i] == "--added":
            added = rest[i + 1]; i += 2
        elif rest[i] == "--no-lint":
            no_lint = True; i += 1
        else:
            i += 1
    on = lambda k: (only is None or k in only) and not (no_lint and k == "lint")
    rep = Report("php_rules")
    allow = load_allowlist(HERE / "php_allowlist.txt")
    if not api.exists():
        print(f"FAIL {api} missing")
        return 2
    files = list_files(api, {".php"}, LINT_DIRS)
    lint_paths = [x for x in os.environ.get("WEX_PHP_LINT_PATHS", "").split(",") if x]
    lint_set = [p for p in files if not lint_paths or any(str(p.relative_to(api)).replace("\\", "/").startswith(x) for x in lint_paths)]
    if on("lint"):
        lint_files(rep, api, lint_set)
    if on("debug") or on("query"):
        for p in files:
            rel = str(p.relative_to(api)).replace("\\", "/")
            if rel.startswith(("tests/", "scripts/")):
                continue
            t = read_text(p)
            if t is None:
                continue
            for n, ln in enumerate(t.split("\n"), 1):
                s = ln.strip()
                if s.startswith(("//", "*", "/*", "#")):
                    continue
                code = re.sub(r"\s//\s.*$", "", ln)
                if on("debug") and not rel.startswith("app/Commands"):
                    for rx, name in DEBUG:
                        if rx.search(code) and not allowed(allow, rel, "debug-call", ln):
                            rep.fail(p, n, "debug-call", f"{name} left in code", ln)
                if on("query") and not rel.startswith(("app/Database/Migrations", "app/Database/Seeds")):
                    hit = RAW_CALL.search(code) or WHERE_CONCAT.search(code) or (SQL_WORD.search(code) and CONCAT_VAR.search(code))
                    if hit and not allowed(allow, rel, "raw-query", ln):
                        rep.fail(p, n, "raw-query", "SQL built by concatenation/interpolation (use bindings or the query builder)", ln)
    if on("strict"):
        af = added_files(api, added)
        if af is None:
            print("WARN strict-types skipped: no git history for merge-base (pass --added FILE)")
        else:
            for p in af:
                rel = str(p.relative_to(api)).replace("\\", "/") if p.is_absolute() and str(p).startswith(str(api)) else str(p)
                if p.suffix != ".php" or rel.startswith(STRICT_EXEMPT) or not p.exists():
                    continue
                head = (read_text(p) or "")[:600]
                if not re.search(r"declare\s*\(\s*strict_types\s*=\s*1\s*\)", head):
                    rep.fail(p, 1, "strict-types", "file added on this branch lacks declare(strict_types=1);")
    if on("routes"):
        route_rules(rep, api)
    return rep.done()


if __name__ == "__main__":
    sys.exit(main())
