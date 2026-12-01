# Meta-verification of tools/verify_all.sh

A checker that cannot fail is broken. `python3 tools/meta_verify_all.py SCRATCH --doc docs/META-VERIFICATION.md` copies only
git-tracked files ({'wex-web': 1203, 'wex-api': 692, 'wex-app': 335}) into a scratch directory (no node_modules, vendor, build or .git; vendor is symlinked),
injects ONE violation per case, runs the matching `verify_all.sh` step on the copy and requires a NEW finding line
(not present in the pristine baseline) matching the expected message. The injected file is restored after each case.

## Result

79 injected violations, 79 caught, 0 not caught.

## Proof table

| # | Rule | Injected violation | Step(s) | Verdict | Proof (first new finding line) |
|---|---|---|---|---|---|
| 1 | legacy colour (CSS, lower case) | `.zz{color:#0a7b83}` in a web CSS module | colors | caught | `colors` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [legacy-color] old colour #0a7b83 (Nile Night/teal set): .zzMeta{color:#0a7b83}` |
| 2 | legacy colour (Dart 0xFF) | `Color(0xFF0B3FBF)` in a Dart screen | colors, flutter-ui | caught | `colors` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [legacy-color] old colour 0xFF0B3FBF (royal blue set): const zzMeta = Color(0xFF0B3FBF);`<br>`flutter-ui` exit 1: `VIOLATION [flutter-color-literal] Color literal outside colors.g.dart -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-we` |
| 3 | legacy colour (manifest) | manifest theme_color set to old indigo #3E4EE8 | colors, manifests | caught | `colors` exit 1: `FAIL wex-web/public/manifest.webmanifest:5: [legacy-color] old colour #3E4EE8 (indigo set): "theme_color": "#3E4EE8",`<br>`manifests` exit 1: `FAIL wex-web/public/manifest.webmanifest:5: [manifest-token] theme_color #3E4EE8 is not a colour token in tokens/tokens.json` |
| 4 | legacy colour (rgba form) | `rgba(11, 63, 191, 0.2)` (old royal blue) in CSS | colors | caught | `colors` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [legacy-color] old colour 11, 63, 191 as RGB (royal blue set): .zzMeta{border:1px solid rgba(11, 63, 191, 0.2)}` |
| 5 | legacy colour (Flutter fromRGBO) | `Color.fromRGBO(11, 31, 42, 1)` (Nile Night) in Dart | colors | caught | `colors` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [legacy-color] old colour 11, 31, 42 as RGB (Nile Night/teal set): final zzMeta = Color.fromRGBO(11, 31, 42, 1);` |
| 6 | legacy colour (API view) | `#F7F6F2` in an API email layout | colors | caught | `colors` exit 1: `FAIL wex-api/app/Views/emails/layout.php:118: [legacy-color] old colour #F7F6F2 (Nile Night/teal set): <style>.zz{background:#F7F6F2}</style>` |
| 7 | legacy token name | `var(--v2-teal500)` in CSS | colors | caught | `colors` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [legacy-token-name] old token name '--v2-teal' (use navy/primary): .zzMeta{color:var(--v2-teal500)}` |
| 8 | legacy token name (royal) | `var(--wex-royal)` in CSS | colors | caught | `colors` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [legacy-token-name] old token name 'royal' (use navy/primary): .zzMeta{color:var(--wex-royal)}` |
| 9 | Flutter snackbar | `ScaffoldMessenger.of(context)` / SnackBar | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [snackbar] SnackBar / ScaffoldMessenger (use AppToast from lib/ui/app_toast.dart) -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-file` |
| 10 | Flutter flutter-colors | `Colors.red` | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [flutter-colors] Colors.* other than Colors.transparent -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5` |
| 11 | Flutter flutter-color-literal | `Color(0xFF123456)` outside colors.g.dart | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [flutter-color-literal] Color literal outside colors.g.dart -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-we` |
| 12 | Flutter blur | `BackdropFilter` | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [blur] BackdropFilter / ImageFilter.blur -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-405` |
| 13 | Flutter nav | Material `NavigationBar(` | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [nav] Material NavigationBar -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067` |
| 14 | Flutter gradient | `LinearGradient(` outside lib/ui/gradients.dart | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [gradient] gradient outside lib/ui/gradients.dart -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898` |
| 15 | Flutter shadow | `BoxShadow(` outside lib/ui/elevation.dart | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [shadow] BoxShadow outside lib/ui/elevation.dart -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-` |
| 16 | Flutter font | hardcoded `fontFamily:` | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [font] hardcoded fontFamily outside the theme -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a` |
| 17 | Flutter print | `print(` call | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [print] print()/debugPrint (use AppLog from lib/core/logging/app_log.dart) -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-` |
| 18 | Flutter childaspect | `childAspectRatio` on a grid | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [childaspect] childAspectRatio on a grid (use content-driven heights) -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-proje` |
| 19 | Flutter dynamic | `dynamic` field | flutter-rules | caught | `flutter-rules` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [dynamic] dynamic type (use Object? or a typed model; Map<String, dynamic> JSON is fine): final dynamic zzMeta = 1;` |
| 20 | Flutter Scaffold+TextField without scroll view | new screen: Scaffold(body: Column(TextField)) | flutter-rules | caught | `flutter-rules` exit 1: `FAIL wex-app/lib/features/zz_meta_screen.dart:6: [scaffold-field] Scaffold body has a text field but no scroll view ancestor (keyboard will cover it): Scaffold(body: Colu` |
| 21 | Web css-gradient | `linear-gradient(red, blue)` in a CSS module | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [css-gradient] gradient other than var(--hero-gradient): .zzMeta{background:linear-gradient(red,blue)}` |
| 22 | Web css-gradient (also via verify_ui) | same stray gradient seen by wex-app verify_ui.sh through the grep shim | flutter-ui | caught | `flutter-ui` exit 1: `VIOLATION [css-gradient] gradient outside --hero-gradient -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-5` |
| 23 | Web css-backdrop | `backdrop-filter: blur(4px)` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [css-backdrop] backdrop-filter is banned: .zzMeta{backdrop-filter:blur(4px)}` |
| 24 | Web css-shadow | `box-shadow: 0 2px 8px #000` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [css-shadow] box-shadow other than the shadow token (var(--shadow-*)): .zzMeta{box-shadow:0 2px 8px #000}` |
| 25 | Web css-physical | `margin-left: 8px` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [css-physical] physical direction property (use logical: margin-inline-*, inset-inline-*, text-align:start): .zzMet` |
| 26 | Web css-physical | `right: 4px` (position) | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.module.css:26: [css-physical] physical direction property (use logical: margin-inline-*, inset-inline-*, text-align:start): .zzMet` |
| 27 | Web dialog | `window.alert('x')` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [dialog] alert() is banned (use the shared modal/toast): export const zzMeta = () => window.alert('x');` |
| 28 | Web dialog | `confirm('x')` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [dialog] confirm() is banned (use the shared modal/toast): export const zzMeta2 = () => confirm('x');` |
| 29 | Web emoji | check-mark emoji in JSX text | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [emoji] emoji / pictographic character (use an icon component): export const zzMeta = () => <p>done ✅</p>;` |
| 30 | Web console-log | `console.log` in production code | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [console-log] console.log/debug/info in production code: console.log('zz');` |
| 31 | Web ts-any | `: any` in a .ts file | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/zzMeta.ts:1: [ts-any] `any` type (use a precise type or unknown): export const a: any = 1;` |
| 32 | Web ts-any | `// @ts-ignore` | web-rules | caught | `web-rules` exit 1: `FAIL wex-web/src/zzMeta2.tsx:1: [ts-any] @ts-ignore/@ts-nocheck: // @ts-ignore` |
| 33 | PHP lint | syntax error in a new app file | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta.php:2: [lint] Parse error: Unclosed '(' on line 2 in /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-p` |
| 34 | PHP lint (tests dir) | syntax error in a tests file | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/tests/zz_meta_check.php:3: [lint] Parse error: syntax error, unexpected end of file, expecting "," or ";" in /data/data/com.termux/files/usr/tmp/claude-10324` |
| 35 | PHP strict_types | added file without declare(strict_types=1) | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta2.php:1: [strict-types] file added on this branch lacks declare(strict_types=1);` |
| 36 | PHP var_dump | `var_dump($x);` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta3.php:6: [debug-call] var_dump left in code: var_dump($x);` |
| 37 | PHP dd() | `dd($x);` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta3.php:6: [debug-call] dd() left in code: dd($x);` |
| 38 | PHP print_r | `print_r($x);` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta3.php:6: [debug-call] print_r (without return flag) left in code: print_r($x);` |
| 39 | PHP raw query | `$db->query("SELECT ... WHERE id = " . $id)` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta4.php:6: [raw-query] SQL built by concatenation/interpolation (use bindings or the query builder): return $db->query("SELECT * FROM users` |
| 40 | PHP raw query (where concat) | `->where('id = ' . $id)` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Libraries/ZzMeta5.php:6: [raw-query] SQL built by concatenation/interpolation (use bindings or the query builder): return $m->where('id = ' . $id)->findA` |
| 41 | PHP route without auth | new `$routes->get('zz-open', ...)` outside any auth group | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Config/Routes.php:117: [route-auth] route without an auth filter and not in tools/public_routes.txt: GET api/v1/zz-open` |
| 42 | PHP route lost its auth filter | `orders` group loses `['filter' => 'auth']` | php-rules | caught | `php-rules` exit 1: `FAIL wex-api/app/Config/Routes.php:64: [route-auth] route without an auth filter and not in tools/public_routes.txt: GET api/v1/orders` |
| 43 | PHP stale public-route entry | tools/public_routes.txt lists a route that does not exist | php-rules | caught | `php-rules` exit 1: `FAIL wex-web/tools/public_routes.txt:57: [route-auth] stale public entry (route no longer exists): GET api/v1/zz-gone` |
| 44 | Illegal order transition | terminal COMPLETED state may go back to PENDING_PAYMENT | api-plain-tests | caught | `api-plain-tests` exit 1: `=== FAIL api-plain-tests (exit 1) log: /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece` |
| 45 | Copy space before ؟ | `هل تريد المتابعة ؟` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [space-before-punct] space before ، ؟ ! : ؛: هل تريد المتابعة ؟`<br>`copy-app` exit 1: `FAIL [space-before-punct] space before ، ؟ ! : ؛ -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-` |
| 46 | Copy space before ، | `الاسم ، الهاتف` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [space-before-punct] space before ، ؟ ! : ؛: الاسم ، الهاتف`<br>`copy-app` exit 1: `FAIL [space-before-punct] space before ، ؟ ! : ؛ -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-` |
| 47 | Copy Latin ? next to Arabic | `هل تريد?` | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [latin-punct] Latin ? , ; next to Arabic letters (use ؟ ، ؛): هل تريد?` |
| 48 | Copy exclamation mark | `تم الطلب!` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [exclamation] exclamation mark: تم الطلب!`<br>`copy-app` exit 1: `FAIL [exclamation] exclamation mark -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece` |
| 49 | Copy double space | `تم  الطلب` (two spaces) | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [double-space] double space: تم  الطلب` |
| 50 | Copy double period .. | `حدث خطأ ..` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [double-dots] '..': حدث خطأ ..`<br>`copy-app` exit 1: `FAIL [double-dots] '..' -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece5187/scratch` |
| 51 | Copy tatweel | `مـرحبا` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [tatweel] tatweel inside a word: مـرحبا`<br>`copy-app` exit 1: `FAIL [tatweel] tatweel -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece5187/scratchp` |
| 52 | Copy Arabic-Indic digits | `لديك ٣ طلبات` | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [arabic-digits] Arabic-Indic digits (use Western 0-9): لديك ٣ طلبات` |
| 53 | Copy emoji in copy | `تم ✅` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [emoji] emoji: تم ✅`<br>`copy-app` exit 1: `FAIL [emoji] emoji -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece5187/scratchpad/m` |
| 54 | Copy missing space after ، | `الاسم،الهاتف` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [no-space-after-punct] missing space after ، ؟ ؛: الاسم،الهاتف`<br>`copy-app` exit 1: `FAIL [no-space-after-punct] missing space after ، ؟ ؛ -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-` |
| 55 | Copy glossary fail word (dialect) | `عايز تكمل` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [glossary:عايز] عايز -> تريد (dialect): عايز تكمل`<br>`copy-app` exit 1: `FAIL [glossary:عايز] عايز -> تريد (dialect) -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-` |
| 56 | Copy glossary fail word (currency) | `٥٠٠ جنيه` spelled `جنيه` | copy-app, copy-all | caught | `copy-all` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [glossary:جنيه] جنيه -> ج.س (currency label is ج.س): السعر 500 جنيه`<br>`copy-app` exit 1: `FAIL [glossary:جنيه] جنيه -> ج.س (currency label is ج.س) -> /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50` |
| 57 | Copy glossary fail word (hamza) | `انشاء حساب` | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [glossary:انشاء] انشاء -> إنشاء: انشاء حساب` |
| 58 | Copy: JSX text node | `<p>تم الطلب !</p>` inside a component | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/src/pages/store/OffersPage.jsx:69: [space-before-punct] space before ، ؟ ! : ؛: تم الطلب !` |
| 59 | Copy: API language file | `..` in app/Language/ar/Store.php | copy-all | caught | `copy-all` exit 1: `FAIL wex-api/app/Language/ar/Store.php:5: [double-dots] '..': حدث خطأ ..` |
| 60 | Copy: API email view | `تم الطلب !` in app/Views/emails/layout.php | copy-all | caught | `copy-all` exit 1: `FAIL wex-api/app/Views/emails/layout.php:118: [space-before-punct] space before ، ؟ ! : ؛: تم الطلب !` |
| 61 | Copy: policy JSON | `!` in public/policies/terms.json title | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/public/policies/terms.json:22: [exclamation] exclamation mark: شروط الاستخدام!` |
| 62 | Copy: warranty word outside sale note and policies | `ضمان` in app copy is a banned phrase (round C: allowed only in the sale note and policy files) | copy-round-c | caught | `copy-round-c` exit 1: `FAIL wex-app/lib/features/cart/cart_screen.dart:328: [banned:ضمان] banned phrase «ضمان» (allowed only in the sale note and the policy files (tools/round_c_allowlist.txt))` |
| 63 | Copy: warranty word (owner flag = fail) | `ضمان` in policy JSON with tools/copy_flags.json warranty_word=fail | copy-all | caught | `copy-all` exit 1: `FAIL wex-web/public/policies/terms.json:22: [glossary:ضمان] ضمان -> الدعم بعد البيع (provisional: owner has not decided warranty wording; field name stays warranty_days):` |
| 64 | Returns: day-based window | `يمكن الإرجاع خلال 7 أيام` replaces the shared return note in docs/copy/strings.ar.json | copy-returns | caught | `copy-returns` exit 1: `FAIL wex-web/docs/copy/strings.ar.json:27: [returns-period] return/refund text names a period (the policy has no day-based window): "product.returnNote": "عاين الجهاز عند` |
| 65 | Returns: accepted after receipt + restocking fee | FAQ answer says returns are accepted after receipt with a restocking fee | copy-returns | caught | `copy-returns` exit 1: `FAIL wex-web/src/content/policies/faq.json:165: [returns-restocking] restocking fee (the policy refunds the full amount, no fees): "ar": "نقبل الإرجاع بعد الاستلام مع رسو` |
| 66 | Contrast (app) | navy600 lightened to #7EA0E6 in wex-app tokens | contrast-app | caught | `contrast-app` exit 1: `=== FAIL contrast-app (exit 1) log: /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece518` |
| 67 | Contrast (web) | --wex-primary lightened to #7EA0E6 (white on primary fails) | contrast-web | caught | `contrast-web` exit 1: `=== FAIL contrast-web (exit 1) log: /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece518` |
| 68 | Contrast (web, secondary text) | --wex-text-secondary lightened to #CCCCCC | contrast-web | caught | `contrast-web` exit 1: `=== FAIL contrast-web (exit 1) log: /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece518` |
| 69 | Manifest without lang | `"lang": "ar"` removed from the store manifest | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/manifest.webmanifest:1: [manifest-field] missing field 'lang'` |
| 70 | Manifest wrong dir | `dir` set to ltr in the admin manifest | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/admin-manifest.webmanifest:11: [manifest-field] dir must be 'rtl', is 'ltr'` |
| 71 | Manifest without maskable icon | admin icon purpose maskable -> any | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/admin-manifest.webmanifest:13: [manifest-icon] no 512x512 maskable icon` |
| 72 | Manifest without id | `"id"` removed from the admin manifest | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/admin-manifest.webmanifest:1: [manifest-field] missing field 'id'` |
| 73 | Manifest colour not a token | admin theme_color #123456 | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/admin-manifest.webmanifest:7: [manifest-token] theme_color #123456 is not a colour token in tokens/tokens.json` |
| 74 | Manifest icon file missing | icon src points to a file that does not exist | manifests | caught | `manifests` exit 1: `FAIL wex-web/public/manifest.webmanifest:25: [manifest-icon] icon file not found: /icons/zz-missing.png?v=navy1` |
| 75 | Service worker cache name without version | literal `cacheName: 'wex-public-api'` in sw.js | manifests | caught | `manifests` exit 1: `FAIL wex-web/src/sw.js:89: [sw-cache] literal unversioned cache name 'wex-public-api' (use cacheName(BUILD_ID, kind)): cacheName: 'wex-public-api',` |
| 76 | Cache helper without version | swCaches.cacheName() stops embedding the build id | manifests | caught | `manifests` exit 1: `FAIL wex-web/src/utils/swCaches.js:1: [sw-cache] cacheName() no longer embeds the build version (expected `wex-v${buildId}-${kind}`)` |
| 77 | OpenAPI route missing | new authenticated route not documented in docs/openapi.yaml | docs-openapi | caught | `docs-openapi` exit 1: `app/Config/Routes.php:42: missing from docs/openapi.yaml: GET /api/v1/me/zz-meta` |
| 78 | Generated tokens.css stale | tokens.json colour edited without regenerating tokens.css | docs-tokens | caught | `docs-tokens` exit 1: `tokens.css is stale: run python3 scripts/gen_tokens.py` |
| 79 | Policy evidence needle moved | route `users/(:num)/status` renamed so a policy evidence needle vanishes | docs-policies | caught | `docs-policies` exit 1: `=== FAIL docs-policies (exit 1) log: /data/data/com.termux/files/usr/tmp/claude-10324/-data-data-com-termux-files-home-projects-wex-web/a5182898-50a1-4056-9ee3-37067ece51` |

## Baseline of the pristine copy (steps used above)

| Step | Baseline exit | Note |
|---|---|---|
| api-plain-tests | 0 | clean, so any injection flips it from PASS to FAIL |
| colors | 0 | clean, so any injection flips it from PASS to FAIL |
| contrast-app | 0 | clean, so any injection flips it from PASS to FAIL |
| contrast-web | 0 | clean, so any injection flips it from PASS to FAIL |
| copy-all | 0 | clean, so any injection flips it from PASS to FAIL |
| copy-app | 0 | clean, so any injection flips it from PASS to FAIL |
| copy-returns | 0 | clean, so any injection flips it from PASS to FAIL |
| copy-round-c | 0 | clean, so any injection flips it from PASS to FAIL |
| docs-openapi | 0 | clean, so any injection flips it from PASS to FAIL |
| docs-policies | 0 | clean, so any injection flips it from PASS to FAIL |
| docs-tokens | 0 | clean, so any injection flips it from PASS to FAIL |
| flutter-rules | 0 | clean, so any injection flips it from PASS to FAIL |
| flutter-ui | 0 | clean, so any injection flips it from PASS to FAIL |
| manifests | 0 | clean, so any injection flips it from PASS to FAIL |
| php-rules | 1 | pre-existing findings; injections are matched against NEW lines only |
| web-rules | 0 | clean, so any injection flips it from PASS to FAIL |

## Real tree

`bash tools/verify_all.sh` on the real tree: **exit 0** in 103s.

```
================ verify_all summary (103s) ================
PASS  colors (6s)
PASS  flutter-ui (3s)
PASS  flutter-rules (1s)
PASS  web-rules (2s)
PASS  php-rules (53s)
PASS  copy-app (0s)
PASS  copy-all (5s)
PASS  copy-round-c (5s)
PASS  copy-returns (3s)
PASS  copy-strings (0s)
PASS  contrast-app (0s)
PASS  contrast-web (1s)
PASS  manifests (0s)
PASS  web-claims (0s)
PASS  web-i18n (1s)
PASS  web-layout (0s)
PASS  web-duplicate-messages (1s)
PASS  web-css-classes (1s)
PASS  web-layout-contract (0s)
PASS  web-contract (1s)
PASS  web-copy (2s)
PASS  web-admin-english (1s)
PASS  web-api-surface (4s)
PASS  web-css-modules (11s)
PASS  docs-openapi (1s)
PASS  docs-tokens (0s)
PASS  docs-policies (1s)
PASS  api-plain-tests (0s)
RESULT: OK
```

## Notes

- Pre-existing findings in the real tree are listed in docs/VERIFY-FINDINGS.md (other repos are not edited by this tooling).
- verify_ui.sh (wex-app) depends on `grep -v` for its css-gradient rule; verify_all.sh installs a ripgrep-based shim when the system grep is broken (Termux).
- Not covered here (CI only): phpunit full suite, `flutter test`, vitest, vite build, eslint.
