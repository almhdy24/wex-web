"""Shared helpers for the WEX verification tools (stdlib only).

Roots come from env WEX_WEB / WEX_API / WEX_APP (default: sibling dirs of wex-web) or CLI flags
--web --api --app. Every finding prints as `path:line: [rule] message` and the tool exits 1 when at
least one FAIL exists (WARN never fails).
"""
import os
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
WEB_DEFAULT = HERE.parent
PRUNE = {"node_modules", "vendor", "build", ".git", ".dart_tool", ".gradle", "dist-ssr", ".idea", "coverage"}

AR = "؀-ۿ"
EMOJI_RE = re.compile(
    "[\U0001F300-\U0001FAFF\U0001F000-\U0001F2FF☀-➿⭐⬆↔-↪⌚-⏿️]"
)


def parse_roots(argv=None):
    """Returns (web, api, app) Paths and the remaining argv."""
    argv = list(sys.argv[1:] if argv is None else argv)
    web = os.environ.get("WEX_WEB") or str(WEB_DEFAULT)
    api = os.environ.get("WEX_API") or str(pathlib.Path(web).parent / "wex-api")
    app = os.environ.get("WEX_APP") or str(pathlib.Path(web).parent / "wex-app")
    rest = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("--web", "--api", "--app") and i + 1 < len(argv):
            v = argv[i + 1]
            if a == "--web":
                web = v
            elif a == "--api":
                api = v
            else:
                app = v
            i += 2
        else:
            rest.append(a)
            i += 1
    return pathlib.Path(web).resolve(), pathlib.Path(api).resolve(), pathlib.Path(app).resolve(), rest


def list_files(root, exts=None, only=None, extra_prune=()):
    """Source files of a repo. Uses git when available (tracked + untracked-not-ignored), else walks
    the tree skipping node_modules/vendor/build/.git. `only` = iterable of top-level path prefixes."""
    root = pathlib.Path(root)
    out = []
    if (root / ".git").exists():
        try:
            r = subprocess.run(["git", "-C", str(root), "ls-files", "-co", "--exclude-standard"],
                               capture_output=True, text=True, check=True)
            rels = [x for x in r.stdout.split("\n") if x]
        except Exception:
            rels = None
    else:
        rels = None
    if rels is None:
        rels = []
        prune = PRUNE | set(extra_prune)
        for dp, dns, fns in os.walk(root):
            dns[:] = [d for d in dns if d not in prune]
            for f in fns:
                rels.append(str(pathlib.Path(dp, f).relative_to(root)))
    for rel in rels:
        p = root / rel
        if any(part in PRUNE for part in p.relative_to(root).parts) or not p.is_file():
            continue
        if exts and p.suffix.lower() not in exts:
            continue
        if only and not any(rel == o or rel.startswith(o.rstrip("/") + "/") for o in only):
            continue
        out.append(p)
    return sorted(out)


def read_text(p):
    try:
        return pathlib.Path(p).read_text(encoding="utf-8")
    except Exception:
        return None


class Report:
    def __init__(self, name):
        self.name = name
        self.fails = 0
        self.warns = 0
        self.base = None

    def _rel(self, path):
        s = str(path)
        for b in self.bases():
            if s.startswith(str(b) + os.sep):
                return os.path.relpath(s, b.parent)
        return s

    def bases(self):
        if self.base is None:
            w, a, p, _ = parse_roots([])
            self.base = [w, a, p]
        return self.base

    def fail(self, path, line, rule, msg, text=""):
        self.fails += 1
        t = f": {text.strip()[:110]}" if text else ""
        print(f"FAIL {self._rel(path)}:{line}: [{rule}] {msg}{t}")

    def warn(self, path, line, rule, msg, text=""):
        self.warns += 1
        t = f": {text.strip()[:110]}" if text else ""
        print(f"WARN {self._rel(path)}:{line}: [{rule}] {msg}{t}")

    def done(self):
        print(f"{self.name}: {self.fails} fail, {self.warns} warn")
        return 1 if self.fails else 0


def load_allowlist(path):
    """Lines `path-substring|rule|reason` (rule may be * ). Returns list of (substr, rule, reason)."""
    out = []
    p = pathlib.Path(path)
    if not p.exists():
        return out
    for ln in p.read_text(encoding="utf-8").splitlines():
        if not ln.strip() or ln.lstrip().startswith("#"):
            continue
        parts = [x.strip() for x in ln.split("|")]
        if len(parts) < 3 or not parts[2]:
            print(f"WARN {p.name}: entry without a reason ignored: {ln}")
            continue
        out.append((parts[0], parts[1], parts[2], parts[3] if len(parts) > 3 else ""))
    return out


def allowed(allow, path, rule, line_text=""):
    s = str(path).replace(os.sep, "/")
    for sub, r, _reason, needle in allow:
        if sub in s and r in ("*", rule) and (not needle or needle in line_text):
            return True
    return False


def scan_dist():
    """The built dist/ is scanned only when it is a fresh CI build (env CI or WEX_SCAN_DIST=1).
    A local dist/ is stale, untracked output of an older design: WEX_SKIP_DIST=1 always wins."""
    if os.environ.get("WEX_SKIP_DIST"):
        return False
    return bool(os.environ.get("CI") or os.environ.get("WEX_SCAN_DIST"))
