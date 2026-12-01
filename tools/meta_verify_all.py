"""Meta-verification: proves every checker in tools/verify_all.sh can fail (stdlib only).

  python3 tools/meta_verify_all.py SCRATCH_DIR [--doc docs/META-VERIFICATION.md] [--only substring] [--skip-real]

1. Copies ONLY tracked files (git ls-files) of wex-web, wex-api, wex-app into SCRATCH_DIR/{wex-web,wex-api,wex-app}
   (no node_modules, vendor, build, .git; vendor/ is symlinked for the plain-PHP checks).
2. Runs each step once on the pristine copy (baseline).
3. For every case injects ONE violation, runs the relevant verify_all steps with that scratch copy as the
   roots, and requires a NEW finding line (not in the baseline output) matching the expected message regex.
4. Optionally runs verify_all on the real tree and records the exit code. Writes the proof table to --doc.
Exit 1 when any injected violation is not caught.
"""
import os
import pathlib
import re
import shutil
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
REAL_WEB = HERE.parent
REAL_API = REAL_WEB.parent / "wex-api"
REAL_APP = REAL_WEB.parent / "wex-app"


def copy_tracked(src, dst):
    r = subprocess.run(["git", "-C", str(src), "ls-files"], capture_output=True, text=True, check=True)
    n = 0
    for rel in r.stdout.split("\n"):
        if not rel:
            continue
        s = src / rel
        if not s.is_file():
            continue
        d = dst / rel
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(s, d)
        n += 1
    return n


def added_php_list(api, out):
    base = subprocess.run(["git", "-C", str(api), "merge-base", "HEAD", "origin/stabilize"], capture_output=True, text=True).stdout.strip()
    lines = []
    if base:
        r = subprocess.run(["git", "-C", str(api), "diff", "--name-status", "--diff-filter=A", base, "HEAD"], capture_output=True, text=True)
        lines = [ln.split("\t", 1)[1] for ln in r.stdout.split("\n") if ln.startswith("A\t")]
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")


class Ctx:
    def __init__(self, scratch):
        self.S = scratch
        self.W = scratch / "wex-web"
        self.API = scratch / "wex-api"
        self.APP = scratch / "wex-app"
        self.added = scratch / "added_php.txt"
        self.env = {**os.environ, "WEX_WEB": str(self.W), "WEX_API": str(self.API), "WEX_APP": str(self.APP),
                    "VERIFY_MAX_LINES": "100000", "WEX_PHP_ADDED": str(self.added), "WEX_SKIP_DIST": "1",
                    "WEX_VERIFY_LOG": str(scratch / "logs")}

    def verify(self, steps, extra_env=None):
        env = {**self.env, **(extra_env or {})}
        env["ONLY"] = ",".join(steps)
        r = subprocess.run(["bash", str(self.W / "tools/verify_all.sh")], capture_output=True, text=True, env=env, cwd=str(self.W))
        return r.returncode, r.stdout + r.stderr


# ---------------------------------------------------------------- injections (return an undo callable)

def append(path, text):
    old = path.read_text(encoding="utf-8")
    path.write_text(old + text, encoding="utf-8")
    return lambda: path.write_text(old, encoding="utf-8")


def replace(path, a, b):
    old = path.read_text(encoding="utf-8")
    assert a in old, (str(path), a)
    path.write_text(old.replace(a, b, 1), encoding="utf-8")
    return lambda: path.write_text(old, encoding="utf-8")


def newfile(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return lambda: path.unlink()


def multi(*undos):
    return lambda: [u() for u in reversed(undos)]


def build_cases(c):
    W, API, APP = c.W, c.API, c.APP
    css = W / "src/pages/store/OffersPage.module.css"
    jsx = W / "src/pages/store/OffersPage.jsx"
    dart = APP / "lib/features/cart/cart_screen.dart"
    routes = API / "app/Config/Routes.php"
    pubm = W / "public/manifest.webmanifest"
    adm = W / "public/admin-manifest.webmanifest"
    lang = API / "app/Language/ar/Store.php"
    layout = API / "app/Views/emails/layout.php"
    term = W / "public/policies/terms.json"
    flags = HERE.parent / "tools"  # placeholder, flags edited in scratch below
    wflags = W / "tools/copy_flags.json"
    P = "\n"
    S = lambda s: s  # readability
    cases = []

    def add(rule, what, steps, expect, inject, env=None):
        cases.append(dict(rule=rule, what=what, steps=steps, expect=expect, inject=inject, env=env or {}))

    # ---- (a) legacy colours and token names
    add("legacy colour (CSS, lower case)", "`.zz{color:#0a7b83}` in a web CSS module", ["colors"], [("colors", r"OffersPage\.module\.css:\d+: \[legacy-color\].*0a7b83")],
        lambda: append(css, "\n.zzMeta{color:#0a7b83}\n"))
    add("legacy colour (Dart 0xFF)", "`Color(0xFF0B3FBF)` in a Dart screen", ["colors", "flutter-ui"],
        [("colors", r"cart_screen\.dart:\d+: \[legacy-color\].*0B3FBF"), ("flutter-ui", r"\[flutter-color-literal\].*cart_screen\.dart")],
        lambda: append(dart, "\nconst zzMeta = Color(0xFF0B3FBF);\n"))
    add("legacy colour (manifest)", "manifest theme_color set to old indigo #3E4EE8", ["colors", "manifests"],
        [("colors", r"manifest\.webmanifest:\d+: \[legacy-color\].*#3E4EE8"), ("manifests", r"\[manifest-token\] theme_color #3E4EE8")],
        lambda: replace(pubm, '"theme_color": "#17356F"', '"theme_color": "#3E4EE8"'))
    add("legacy colour (rgba form)", "`rgba(11, 63, 191, 0.2)` (old royal blue) in CSS", ["colors"], [("colors", r"OffersPage\.module\.css:\d+: \[legacy-color\].*11, 63, 191")],
        lambda: append(css, "\n.zzMeta{border:1px solid rgba(11, 63, 191, 0.2)}\n"))
    add("legacy colour (Flutter fromRGBO)", "`Color.fromRGBO(11, 31, 42, 1)` (Nile Night) in Dart", ["colors"], [("colors", r"cart_screen\.dart:\d+: \[legacy-color\].*11, 31, 42")],
        lambda: append(dart, "\nfinal zzMeta = Color.fromRGBO(11, 31, 42, 1);\n"))
    add("legacy colour (API view)", "`#F7F6F2` in an API email layout", ["colors"], [("colors", r"emails/layout\.php:\d+: \[legacy-color\].*F7F6F2")],
        lambda: append(layout, "\n<style>.zz{background:#F7F6F2}</style>\n"))
    add("legacy token name", "`var(--v2-teal500)` in CSS", ["colors"], [("colors", r"OffersPage\.module\.css:\d+: \[legacy-token-name\].*teal")],
        lambda: append(css, "\n.zzMeta{color:var(--v2-teal500)}\n"))
    add("legacy token name (royal)", "`var(--wex-royal)` in CSS", ["colors"], [("colors", r"OffersPage\.module\.css:\d+: \[legacy-token-name\].*royal")],
        lambda: append(css, "\n.zzMeta{color:var(--wex-royal)}\n"))

    # ---- (b) Flutter
    vu = lambda rule, what, code, rx=None: add(f"Flutter {rule}", what, ["flutter-ui"], [("flutter-ui", rf"VIOLATION \[{re.escape(rule)}\].*cart_screen\.dart")],
                                               lambda: append(dart, "\n" + code + "\n"))
    vu("snackbar", "`ScaffoldMessenger.of(context)` / SnackBar", "final zzMeta = SnackBar(content: Text('x'));")
    vu("flutter-colors", "`Colors.red`", "const zzMeta = Colors.red;")
    vu("flutter-color-literal", "`Color(0xFF123456)` outside colors.g.dart", "const zzMeta = Color(0xFF123456);")
    vu("blur", "`BackdropFilter`", "final zzMeta = BackdropFilter;")
    vu("nav", "Material `NavigationBar(`", "final zzMeta = NavigationBar(destinations: []);")
    vu("gradient", "`LinearGradient(` outside lib/ui/gradients.dart", "const zzMeta = LinearGradient(colors: []);")
    vu("shadow", "`BoxShadow(` outside lib/ui/elevation.dart", "const zzMeta = BoxShadow(blurRadius: 4);")
    vu("font", "hardcoded `fontFamily:`", "const zzMeta = TextStyle(fontFamily: 'Foo');")
    vu("print", "`print(` call", "void zzMeta() { print('x'); }")
    vu("childaspect", "`childAspectRatio` on a grid", "const zzMeta = SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, childAspectRatio: 0.7);")
    add("Flutter dynamic", "`dynamic` field", ["flutter-rules"], [("flutter-rules", r"cart_screen\.dart:\d+: \[dynamic\]")],
        lambda: append(dart, "\nfinal dynamic zzMeta = 1;\n"))
    add("Flutter Scaffold+TextField without scroll view", "new screen: Scaffold(body: Column(TextField))", ["flutter-rules"],
        [("flutter-rules", r"zz_meta_screen\.dart:\d+: \[scaffold-field\]")],
        lambda: newfile(APP / "lib/features/zz_meta_screen.dart",
                        "import 'package:flutter/material.dart';\nclass ZzMeta extends StatelessWidget {\n  const ZzMeta({super.key});\n  @override\n  Widget build(BuildContext context) =>\n      Scaffold(body: Column(children: [TextField()]));\n}\n"))

    # ---- (c) web / admin
    wr = lambda rule, what, inj, rx, path_rx: add(f"Web {rule}", what, ["web-rules"], [("web-rules", rf"{path_rx}:\d+: \[{rule}\]")], inj)
    wr("css-gradient", "`linear-gradient(red, blue)` in a CSS module", lambda: append(css, "\n.zzMeta{background:linear-gradient(red,blue)}\n"), None, r"OffersPage\.module\.css")
    add("Web css-gradient (also via verify_ui)", "same stray gradient seen by wex-app verify_ui.sh through the grep shim", ["flutter-ui"], [("flutter-ui", r"VIOLATION \[css-gradient\].*OffersPage\.module\.css")],
        lambda: append(css, "\n.zzMeta{background:linear-gradient(red,blue)}\n"))
    wr("css-backdrop", "`backdrop-filter: blur(4px)`", lambda: append(css, "\n.zzMeta{backdrop-filter:blur(4px)}\n"), None, r"OffersPage\.module\.css")
    wr("css-shadow", "`box-shadow: 0 2px 8px #000`", lambda: append(css, "\n.zzMeta{box-shadow:0 2px 8px #000}\n"), None, r"OffersPage\.module\.css")
    wr("css-physical", "`margin-left: 8px`", lambda: append(css, "\n.zzMeta{margin-left:8px}\n"), None, r"OffersPage\.module\.css")
    wr("css-physical", "`right: 4px` (position)", lambda: append(css, "\n.zzMeta{position:absolute;right: 4px}\n"), None, r"OffersPage\.module\.css")
    wr("dialog", "`window.alert('x')`", lambda: append(jsx, "\nexport const zzMeta = () => window.alert('x');\n"), None, r"OffersPage\.jsx")
    wr("dialog", "`confirm('x')`", lambda: append(jsx, "\nexport const zzMeta2 = () => confirm('x');\n"), None, r"OffersPage\.jsx")
    wr("emoji", "check-mark emoji in JSX text", lambda: append(jsx, "\nexport const zzMeta = () => <p>done ✅</p>;\n"), None, r"OffersPage\.jsx")
    wr("console-log", "`console.log` in production code", lambda: append(jsx, "\nconsole.log('zz');\n"), None, r"OffersPage\.jsx")
    wr("ts-any", "`: any` in a .ts file", lambda: newfile(W / "src/zzMeta.ts", "export const a: any = 1;\n"), None, r"zzMeta\.ts")
    wr("ts-any", "`// @ts-ignore`", lambda: newfile(W / "src/zzMeta2.tsx", "// @ts-ignore\nexport const b = 1;\n"), None, r"zzMeta2\.tsx")

    # ---- (d) PHP
    add("PHP lint", "syntax error in a new app file", ["php-rules"], [("php-rules", r"ZzMeta\.php:\d+: \[lint\]")],
        lambda: newfile(API / "app/Libraries/ZzMeta.php", "<?php\nfunction (\n"), {"WEX_PHP_ONLY": "lint", "WEX_PHP_LINT_PATHS": "app/Libraries"})
    add("PHP lint (tests dir)", "syntax error in a tests file", ["php-rules"], [("php-rules", r"zz_meta_check\.php:\d+: \[lint\]")],
        lambda: newfile(API / "tests/zz_meta_check.php", "<?php\necho 'x'\n"), {"WEX_PHP_ONLY": "lint", "WEX_PHP_LINT_PATHS": "tests/zz_meta"})

    def strict_inject():
        u = newfile(API / "app/Libraries/ZzMeta2.php", "<?php\n\nnamespace App\\Libraries;\n\nclass ZzMeta2 {}\n")
        old = c.added.read_text(encoding="utf-8")
        c.added.write_text(old + "app/Libraries/ZzMeta2.php\n", encoding="utf-8")
        return multi(u, lambda: c.added.write_text(old, encoding="utf-8"))
    add("PHP strict_types", "added file without declare(strict_types=1)", ["php-rules"], [("php-rules", r"ZzMeta2\.php:\d+: \[strict-types\]")], strict_inject, {"WEX_PHP_ONLY": "strict"})
    dbg = lambda what, code, nm: add(f"PHP {nm}", what, ["php-rules"], [("php-rules", r"ZzMeta3\.php:\d+: \[debug-call\]")],
                                     lambda: newfile(API / "app/Libraries/ZzMeta3.php", "<?php\n\ndeclare(strict_types=1);\n\nfunction zz($x) {\n    " + code + "\n}\n"), {"WEX_PHP_ONLY": "debug"})
    dbg("`var_dump($x);`", "var_dump($x);", "var_dump")
    dbg("`dd($x);`", "dd($x);", "dd()")
    dbg("`print_r($x);`", "print_r($x);", "print_r")
    add("PHP raw query", "`$db->query(\"SELECT ... WHERE id = \" . $id)`", ["php-rules"], [("php-rules", r"ZzMeta4\.php:\d+: \[raw-query\]")],
        lambda: newfile(API / "app/Libraries/ZzMeta4.php", "<?php\n\ndeclare(strict_types=1);\n\nfunction zz($db, $id) {\n    return $db->query(\"SELECT * FROM users WHERE id = \" . $id);\n}\n"), {"WEX_PHP_ONLY": "query"})
    add("PHP raw query (where concat)", "`->where('id = ' . $id)`", ["php-rules"], [("php-rules", r"ZzMeta5\.php:\d+: \[raw-query\]")],
        lambda: newfile(API / "app/Libraries/ZzMeta5.php", "<?php\n\ndeclare(strict_types=1);\n\nfunction zz($m, $id) {\n    return $m->where('id = ' . $id)->findAll();\n}\n"), {"WEX_PHP_ONLY": "query"})
    add("PHP route without auth", "new `$routes->get('zz-open', ...)` outside any auth group", ["php-rules"], [("php-rules", r"Routes\.php:\d+: \[route-auth\].*GET api/v1/zz-open")],
        lambda: replace(routes, "    $routes->get('shop', 'SettingsController::shop');", "    $routes->get('shop', 'SettingsController::shop');\n    $routes->get('zz-open', 'SettingsController::zz');"), {"WEX_PHP_ONLY": "routes"})
    add("PHP route lost its auth filter", "`orders` group loses `['filter' => 'auth']`", ["php-rules"], [("php-rules", r"Routes\.php:\d+: \[route-auth\].*GET api/v1/orders")],
        lambda: replace(routes, "$routes->group('orders', ['filter' => 'auth'],", "$routes->group('orders', [],"), {"WEX_PHP_ONLY": "routes"})
    add("PHP stale public-route entry", "tools/public_routes.txt lists a route that does not exist", ["php-rules"], [("php-rules", r"public_routes\.txt:\d+: \[route-auth\].*stale public entry")],
        lambda: append(W / "tools/public_routes.txt", "GET api/v1/zz-gone|meta test\n"), {"WEX_PHP_ONLY": "routes"})
    add("Illegal order transition", "terminal COMPLETED state may go back to PENDING_PAYMENT", ["api-plain-tests"], [("api-plain-tests", r"FAIL ")],
        lambda: replace(API / "app/Services/OrderStateMachine.php", "Wex::ORDER_STATUS_COMPLETED => [], // Terminal state", "Wex::ORDER_STATUS_COMPLETED => [Wex::ORDER_STATUS_PENDING_PAYMENT],"))

    # ---- (e) copy
    def cp(rule, what, text, rx, extra_expect=None, target="dart"):
        if target == "dart":
            inj = lambda: append(dart, f"\nconst zzMeta = '{text}';\n"); f = r"cart_screen\.dart"
        else:
            inj = lambda: append(jsx, f"\nexport const zzMeta = '{text}';\n"); f = r"OffersPage\.jsx"
        exp = [("copy-all", rf"{f}:\d+: \[{rx}\]")]
        if extra_expect and target == "dart":
            exp.append(("copy-app", extra_expect.replace("FILE", f)))
        add(f"Copy {rule}", what, ["copy-app", "copy-all"] if extra_expect and target == "dart" else ["copy-all"], exp, inj)
    cp("space before ؟", "`هل تريد المتابعة ؟`", "هل تريد المتابعة ؟", "space-before-punct", r"space-before-punct.*FILE")
    cp("space before ،", "`الاسم ، الهاتف`", "الاسم ، الهاتف", "space-before-punct", r"space-before-punct.*FILE")
    cp("Latin ? next to Arabic", "`هل تريد?`", "هل تريد?", "latin-punct", r"latin-punct.*FILE", "jsx")
    cp("exclamation mark", "`تم الطلب!`", "تم الطلب!", "exclamation", r"exclamation.*FILE")
    cp("double space", "`تم  الطلب` (two spaces)", "تم  الطلب", "double-space", r"double-space.*FILE", "jsx")
    cp("double period ..", "`حدث خطأ ..`", "حدث خطأ ..", "double-dots", r"double-dots.*FILE")
    cp("tatweel", "`مـرحبا`", "مـرحبا", "tatweel", r"tatweel.*FILE")
    cp("Arabic-Indic digits", "`لديك ٣ طلبات`", "لديك ٣ طلبات", "arabic-digits", r"arabic-digits.*FILE", "jsx")
    cp("emoji in copy", "`تم ✅`", "تم ✅", "emoji", r"emoji.*FILE")
    cp("missing space after ،", "`الاسم،الهاتف`", "الاسم،الهاتف", "no-space-after-punct", r"no-space-after-punct.*FILE")
    cp("glossary fail word (dialect)", "`عايز تكمل`", "عايز تكمل", r"glossary:عايز", r"glossary:عايز.*FILE")
    cp("glossary fail word (currency)", "`٥٠٠ جنيه` spelled `جنيه`", "السعر 500 جنيه", r"glossary:جنيه", r"glossary:جنيه.*FILE")
    cp("glossary fail word (hamza)", "`انشاء حساب`", "انشاء حساب", r"glossary:انشاء", r"glossary:انشاء.*FILE", "jsx")
    add("Copy: JSX text node", "`<p>تم الطلب !</p>` inside a component", ["copy-all"], [("copy-all", r"OffersPage\.jsx:\d+: \[space-before-punct\]")],
        lambda: append(jsx, "\nexport const zzMeta = () => <p>تم الطلب !</p>;\n"))
    add("Copy: API language file", "`..` in app/Language/ar/Store.php", ["copy-all"], [("copy-all", r"Language/ar/Store\.php:\d+: \[double-dots\]")],
        lambda: replace(lang, "return [\n", "return [\n    'zz_meta' => 'حدث خطأ ..',\n"))
    add("Copy: API email view", "`تم الطلب !` in app/Views/emails/layout.php", ["copy-all"], [("copy-all", r"emails/layout\.php:\d+: \[space-before-punct\]")],
        lambda: append(layout, "\n<p>تم الطلب !</p>\n"))
    add("Copy: policy JSON", "`!` in public/policies/terms.json title", ["copy-all"], [("copy-all", r"policies/terms\.json:\d+: \[exclamation\]")],
        lambda: replace(term, '"ar": "شروط الاستخدام"', '"ar": "شروط الاستخدام!"'))
    add("Copy: warranty word outside sale note and policies", "`ضمان` in app copy is a banned phrase (round C: allowed only in the sale note and policy files)", ["copy-round-c"], [("copy-round-c", r"cart_screen\.dart:\d+: \[banned:ضمان\]")],
        lambda: append(dart, "\nconst zzMeta = 'ضمان لمدة سنة';\n"))
    add("Copy: warranty word (owner flag = fail)", "`ضمان` in policy JSON with tools/copy_flags.json warranty_word=fail", ["copy-all"], [("copy-all", r"FAIL .*policies/terms\.json:\d+: \[glossary:ضمان\]")],
        lambda: multi(replace(term, '"ar": "شروط الاستخدام"', '"ar": "ضمان الجهاز"'), replace(wflags, '"warranty_word": "warn"', '"warranty_word": "fail"')))

    add("Returns: day-based window", "`يمكن الإرجاع خلال 7 أيام` replaces the shared return note in docs/copy/strings.ar.json", ["copy-returns"], [("copy-returns", r"strings\.ar\.json:\d+: \[returns-period\]")],
        lambda: replace(W / "docs/copy/strings.ar.json", "ولا إرجاع بعد الاستلام.", "ويمكن الإرجاع خلال 7 أيام."))
    add("Returns: accepted after receipt + restocking fee", "FAQ answer says returns are accepted after receipt with a restocking fee", ["copy-returns"], [("copy-returns", r"policies/faq\.json:\d+: \[returns-(accepted|restocking)\]")],
        lambda: replace(W / "src/content/policies/faq.json", "نعم، من صفحة الطلب ما دام في انتظار التحويل البنكي. بعد الدفع تواصل مع المحل.", "نقبل الإرجاع بعد الاستلام مع رسوم إعادة التخزين."))

    # ---- (f) contrast
    add("Contrast (app)", "navy600 lightened to #7EA0E6 in wex-app tokens", ["contrast-app"], [("contrast-app", r"FAIL|failing")],
        lambda: replace(APP / "tokens/tokens.json", '"navy600": "#17356F"', '"navy600": "#7EA0E6"'))
    add("Contrast (web)", "--wex-primary lightened to #7EA0E6 (white on primary fails)", ["contrast-web"], [("contrast-web", r"❌|FAIL|fail")],
        lambda: replace(W / "src/styles/tokens.css", "--wex-primary: #17356F;", "--wex-primary: #7EA0E6;"))
    add("Contrast (web, secondary text)", "--wex-text-secondary lightened to #CCCCCC", ["contrast-web"], [("contrast-web", r"❌|FAIL|fail")],
        lambda: replace(W / "src/styles/tokens.css", "--wex-text-secondary: #55627A;", "--wex-text-secondary: #CCCCCC;"))

    # ---- (g) manifests / service worker
    add("Manifest without lang", "`\"lang\": \"ar\"` removed from the store manifest", ["manifests"], [("manifests", r"manifest\.webmanifest:\d+: \[manifest-field\] missing field 'lang'")],
        lambda: replace(pubm, '  "lang": "ar",\n', ""))
    add("Manifest wrong dir", "`dir` set to ltr in the admin manifest", ["manifests"], [("manifests", r"admin-manifest\.webmanifest:\d+: \[manifest-field\] dir must be 'rtl'")],
        lambda: replace(adm, '"dir": "rtl"', '"dir": "ltr"'))
    add("Manifest without maskable icon", "admin icon purpose maskable -> any", ["manifests"], [("manifests", r"admin-manifest\.webmanifest:\d+: \[manifest-icon\] no 512x512 maskable icon")],
        lambda: replace(adm, '"purpose": "maskable"', '"purpose": "any"'))
    add("Manifest without id", "`\"id\"` removed from the admin manifest", ["manifests"], [("manifests", r"admin-manifest\.webmanifest:\d+: \[manifest-field\] missing field 'id'")],
        lambda: replace(adm, '  "id": "/admin/",\n', ""))
    add("Manifest colour not a token", "admin theme_color #123456", ["manifests"], [("manifests", r"admin-manifest\.webmanifest:\d+: \[manifest-token\] theme_color #123456")],
        lambda: replace(adm, '"theme_color": "#0A1A33"', '"theme_color": "#123456"'))
    add("Manifest icon file missing", "icon src points to a file that does not exist", ["manifests"], [("manifests", r"\[manifest-icon\] icon file not found")],
        lambda: replace(pubm, "/icons/maskable-512.png?v=navy1", "/icons/zz-missing.png?v=navy1"))
    add("Service worker cache name without version", "literal `cacheName: 'wex-public-api'` in sw.js", ["manifests"], [("manifests", r"sw\.js:\d+: \[sw-cache\] literal unversioned cache name")],
        lambda: replace(W / "src/sw.js", "cacheName(BUILD_ID, 'public-api')", "'wex-public-api'"))
    add("Cache helper without version", "swCaches.cacheName() stops embedding the build id", ["manifests"], [("manifests", r"swCaches\.js:\d+: \[sw-cache\] cacheName\(\) no longer embeds")],
        lambda: replace(W / "src/utils/swCaches.js", "`${CACHE_PREFIX}v${buildId}-${kind}`", "`${CACHE_PREFIX}${kind}`"))

    # ---- (h) docs consistency
    add("OpenAPI route missing", "new authenticated route not documented in docs/openapi.yaml", ["docs-openapi"], [("docs-openapi", r"zz-meta")],
        lambda: replace(routes, "        $routes->get('/', 'MeController::show');", "        $routes->get('/', 'MeController::show');\n        $routes->get('zz-meta', 'MeController::zz');"))
    add("Generated tokens.css stale", "tokens.json colour edited without regenerating tokens.css", ["docs-tokens"], [("docs-tokens", r"stale")],
        lambda: replace(W / "tokens/tokens.json", '"sun500": "#F0A530"', '"sun500": "#F0A531"'))
    add("Policy evidence needle moved", "route `users/(:num)/status` renamed so a policy evidence needle vanishes", ["docs-policies"], [("docs-policies", r"needle|not found|users/\(:num\)/status|FAIL|rror")],
        lambda: replace(routes, "users/(:num)/status", "users/(:num)/state"))
    return cases


def norm_lines(out):
    return [ln for ln in out.split("\n") if ln.strip()]


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 2
    scratch = pathlib.Path(args[0]).resolve()
    doc = None
    only = None
    skip_real = "--skip-real" in args
    if "--doc" in args:
        doc = pathlib.Path(args[args.index("--doc") + 1])
    if "--only" in args:
        only = args[args.index("--only") + 1]
    if scratch.exists():
        shutil.rmtree(scratch)
    scratch.mkdir(parents=True)
    t0 = time.time()
    counts = {}
    for name, src in (("wex-web", REAL_WEB), ("wex-api", REAL_API), ("wex-app", REAL_APP)):
        counts[name] = copy_tracked(src, scratch / name)
    # vendor/ is a real directory of symlinks, except composer/ which is COPIED: Composer's autoloader derives its
    # base directory from its own location, so a symlinked composer/ would load the REAL app/ classes and hide every
    # injected violation from the plain-PHP checks.
    sv = scratch / "wex-api/vendor"
    sv.mkdir(parents=True, exist_ok=True)
    for entry in (REAL_API / "vendor").iterdir():
        if entry.name == "composer":
            shutil.copytree(entry, sv / "composer")
        elif entry.is_file():
            shutil.copy2(entry, sv / entry.name)  # autoload.php must live in the scratch tree: __DIR__ decides which composer/ is used
        else:
            (sv / entry.name).symlink_to(entry)
    c = Ctx(scratch)
    added_php_list(REAL_API, c.added)
    print(f"copied tracked files only: {counts} (no node_modules/vendor/build/.git; vendor symlinked) in {time.time() - t0:.0f}s")
    cases = build_cases(c)
    # baseline per step
    all_steps = sorted({s for cs in cases for s in cs["steps"]})
    base = {}
    for st in all_steps:
        envx = {}
        for cs in cases:
            if st in cs["steps"] and cs["env"]:
                pass
        rc, out = c.verify([st])
        base[(st, "")] = (rc, set(norm_lines(out)))
        print(f"baseline {st}: exit {rc}, {len(norm_lines(out))} lines")
    results = []
    for cs in cases:
        if only and only not in cs["what"] and only not in cs["rule"]:
            continue
        undo = cs["inject"]()
        try:
            proofs = []
            ok = True
            rc_all = []
            outs = {}
            for st in cs["steps"]:
                rc, out = c.verify([st], cs["env"])
                outs[st] = (rc, out)
                rc_all.append((st, rc))
            for st, rx in cs["expect"]:
                rc, out = outs[st]
                # baseline run for the same env (php env restricts what runs), so compare with the pristine baseline of the step
                bset = base[(st, "")][1]
                new = [ln for ln in norm_lines(out) if ln not in bset]
                hit = next((ln for ln in new if re.search(rx, ln)), None)
                if rc == 0 or hit is None:
                    ok = False
                    proofs.append((st, rc, None))
                else:
                    proofs.append((st, rc, hit))
        finally:
            undo()
        results.append((cs, ok, proofs))
        mark = "CAUGHT    " if ok else "NOT CAUGHT"
        print(f"{mark} {cs['rule']}: {cs['what']}")
        for st, rc, hit in proofs:
            print(f"     [{st} exit {rc}] {hit[:190] if hit else '-- no matching new finding --'}")
    # sanity: restored scratch behaves like baseline for the cheap steps
    rc, out = c.verify(["docs-tokens", "manifests", "contrast-app"])
    print(f"restored scratch re-check (docs-tokens, manifests, contrast-app): exit {rc}")
    uncaught = [r for r in results if not r[1]]
    real = None
    if not skip_real and not only:
        t1 = time.time()
        env = {**os.environ, "VERIFY_MAX_LINES": "5", "WEX_VERIFY_LOG": str(scratch / "real-logs")}
        for k in ("WEX_WEB", "WEX_API", "WEX_APP", "ONLY"):
            env.pop(k, None)
        r = subprocess.run(["bash", str(REAL_WEB / "tools/verify_all.sh")], capture_output=True, text=True, env=env, cwd=str(REAL_WEB))
        real = (r.returncode, r.stdout, time.time() - t1)
        print(f"real tree verify_all: exit {r.returncode} in {real[2]:.0f}s")
    if doc:
        write_doc(doc, results, base, real, counts)
    print(f"injected {len(results)}, uncaught {len(uncaught)}")
    return 1 if uncaught else 0


def write_doc(doc, results, base, real, counts):
    L = ["# Meta-verification of tools/verify_all.sh", "",
         "A checker that cannot fail is broken. `python3 tools/meta_verify_all.py SCRATCH --doc docs/META-VERIFICATION.md` copies only",
         f"git-tracked files ({counts}) into a scratch directory (no node_modules, vendor, build or .git; vendor is symlinked),",
         "injects ONE violation per case, runs the matching `verify_all.sh` step on the copy and requires a NEW finding line",
         "(not present in the pristine baseline) matching the expected message. The injected file is restored after each case.", "",
         "## Result", ""]
    unc = [r for r in results if not r[1]]
    L.append(f"{len(results)} injected violations, {len(results) - len(unc)} caught, {len(unc)} not caught.")
    L += ["", "## Proof table", "", "| # | Rule | Injected violation | Step(s) | Verdict | Proof (first new finding line) |", "|---|---|---|---|---|---|"]
    for i, (cs, ok, proofs) in enumerate(results, 1):
        pr = "<br>".join(f"`{st}` exit {rc}: " + (("`" + hit.replace("|", "\\|")[:170] + "`") if hit else "NOT CAUGHT") for st, rc, hit in proofs)
        L.append(f"| {i} | {cs['rule']} | {cs['what'].replace('|', '\\|')} | {', '.join(cs['steps'])} | {'caught' if ok else 'NOT CAUGHT'} | {pr} |")
    L += ["", "## Baseline of the pristine copy (steps used above)", "", "| Step | Baseline exit | Note |", "|---|---|---|"]
    for (st, _), (rc, lines) in sorted(base.items()):
        L.append(f"| {st} | {rc} | {'pre-existing findings; injections are matched against NEW lines only' if rc else 'clean, so any injection flips it from PASS to FAIL'} |")
    if real:
        rc, out, secs = real
        summ = out[out.find("================ verify_all summary"):]
        L += ["", "## Real tree", "", f"`bash tools/verify_all.sh` on the real tree: **exit {rc}** in {secs:.0f}s.", "", "```", summ.strip(), "```"]
    L += ["", "## Notes", "",
          "- Pre-existing findings in the real tree are listed in docs/VERIFY-FINDINGS.md (other repos are not edited by this tooling).",
          "- verify_ui.sh (wex-app) depends on `grep -v` for its css-gradient rule; verify_all.sh installs a ripgrep-based shim when the system grep is broken (Termux).",
          "- Not covered here (CI only): phpunit full suite, `flutter test`, vitest, vite build, eslint."]
    pathlib.Path(doc).write_text("\n".join(L) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
