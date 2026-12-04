# Copy review (round: network states and voice)

Source of truth: `docs/copy/strings.ar.json`, generated into web, app (and API when a target is passed) by `tools/gen_strings.py`. Terms: `docs/copy/GLOSSARY.md`.

## Counts

- Shared strings rewritten: 35; added: 12; removed: 5; total keys now 140 (was 133).
- In-place literals rewritten outside the strings file: see the last section (count stated there).
- **Total Arabic strings rewritten: 141** (shared changed + shared added + in-place literals).

## Allowed fixed phrases (first-person plural is otherwise banned)

- «تواصل معنا»
- «اتصل بنا»
- «راسلنا على واتساب»
- «من نحن» (page heading)
- Status names starting with «تم»: «تم التأكيد», «تم التسليم»

## Shared strings: changed (before -> after)

| Key | Before | After | Reason |
|---|---|---|---|
| `trust.delivery` | استلام من المحل أو توصيل | الاستلام من المحل أو التوصيل | noun phrase with الـ |
| `home.request.body` | أخبرنا بمواصفاتك وميزانيتك عبر واتساب، ونعرض عليك ما يتوفر. | أرسل مواصفاتك وميزانيتك على واتساب، وتصلك الأجهزة المتوفرة. | first-person plural removed (أخبرنا/نعرض); shorter |
| `product.alert` | تنبيه السعر | نبّهني عند انخفاض السعر | imperative CTA, same form as the other actions |
| `product.alert.on` | سنُعلمك عند انخفاض السعر. | يصلك إشعار عند انخفاض السعر. | no «سنُعلمك»; says what the customer gets |
| `product.share` | مشاركة | شارك | imperative like the other buttons |
| `product.priceNote` | السعر قابل للتغيير حتى إتمام الطلب، ثم يُثبَّت لمدة {duration}. | قد يتغير السعر قبل إتمام الطلب. بعد الطلب يثبت السعر {duration}. | two short sentences; plain verbs |
| `product.priceNote.short` | السعر قابل للتغيير حتى إتمام الطلب. | قد يتغير السعر قبل إتمام الطلب. | plain wording |
| `product.howto.3` | ارفع إشعار التحويل، وسنؤكد طلبك بعد التحقق منه. | ارفع إشعار التحويل. يتأكد طلبك بعد مراجعته. | no «سنؤكد»; two short sentences |
| `product.returnNote` | عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ فورًا، ولا إرجاع بعد الاستلام. | عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح، يُرد إليك المبلغ فورًا. لا إرجاع بعد الاستلام. | three short sentences; legal meaning unchanged (no returns after receipt, refund for a clear technical defect) |
| `stock.left.1` | متبقٍّ جهاز واحد | بقي جهاز واحد | «بقي» reads naturally, «متبقٍّ» is stiff |
| `stock.left.2` | متبقٍّ جهازان | بقي جهازان | same |
| `err.rate` | محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة. | عدد المحاولات كبير. انتظر قليلًا ثم أعد المحاولة. | clearer, no «محاولات كثيرة» fragment |
| `err.retry` | إعادة المحاولة | أعد المحاولة | imperative, same as err.retryNow |
| `err.copyRef` | نسخ الرقم | انسخ الرقم | imperative |
| `order.status.out_for_delivery` | خرج للتوصيل | قيد التوصيل | status wording, not an event verb |
| `order.status.rejected` | تعذّر التحقق من التحويل | تعذّر التحقق من إشعار التحويل | names the receipt (إشعار التحويل) per glossary |
| `notify.paid` | تم تأكيد دفعك للطلب {orderNo}. | تأكد دفع الطلب {orderNo}. | no passive «تم»; shorter |
| `notify.lockEnding` | ينتهي تثبيت السعر لطلبك {orderNo} خلال {duration}. | ينتهي تثبيت سعر الطلب {orderNo} خلال {duration}. | shorter; «سعر الطلب» instead of «تثبيت السعر لطلبك» |
| `notify.lockExtended` | تم تمديد مدة تثبيت السعر حتى {time}. | مُدّد تثبيت السعر حتى {time}. | no passive «تم» |
| `account.dataSaver.hint` | صور أصغر، ولا تحميل مسبق للصور. | صور أصغر دون تحميل مسبق. | one short clause |
| `checkout.whatsappHint` | تعذّر الوصول إلى الخادم. إن لم يصلك رقم الطلب، أرسله إلينا عبر واتساب. | تعذّر الوصول إلى الخادم. إن لم يصلك رقم الطلب، أرسل الطلب عبر واتساب. | no «إلينا» (plural voice) |
| `upload.kept` | لم يكتمل الرفع، وصورتك ما زالت محفوظة هنا. | لم يكتمل الرفع. الصورة ما زالت محفوظة. | two short sentences; no «هنا» |
| `err.notFound.title` | لم نجد هذه الصفحة | الصفحة غير موجودة | no «لم نجد» (plural voice) |
| `err.notFound.cta` | الرئيسية | العودة إلى الرئيسية | full action phrase |
| `compare.addToCart` | أضف للسلة | أضف إلى السلة | same wording as product.addToCart |
| `compare.remove` | إزالة من المقارنة | أزل من المقارنة | imperative |
| `update.sheet.body` | يتوفر إصدار أحدث من التطبيق بتحسينات وإصلاحات. يمكنك متابعة التصفح أثناء تنزيله. | يتوفر إصدار أحدث فيه تحسينات وإصلاحات. تابع التصفح أثناء التنزيل. | no «يمكنك»; shorter |
| `update.sheet.bodyStrong` | مضى وقت على صدور هذا التحديث. ننصح بتثبيته للحصول على آخر الإصلاحات. | صدر هذا التحديث منذ مدة. ثبّته للحصول على آخر الإصلاحات. | no «ننصح» (plural voice) |
| `update.downloading` | جارٍ تنزيل التحديث… | جارٍ تنزيل التحديث... | ASCII three dots |
| `update.downloadingPct` | جارٍ تنزيل التحديث… {percent}٪ | جارٍ تنزيل التحديث... {percent}% | ASCII three dots and % sign |
| `update.check` | التحقق من التحديثات | ابحث عن تحديث | shorter imperative |
| `update.checking` | جارٍ التحقق من التحديثات… | جارٍ البحث عن تحديث... | matches update.check; ASCII dots |
| `err.sendSupport` | أرسل للدعم | أرسل إلى الدعم | complete preposition: «إلى» |
| `promo.platform.app.warn` | هذا البنر يظهر في التطبيق فقط | هذا الإعلان يظهر في التطبيق فقط. | glossary: الإعلان not بنر; full stop |
| `promo.platform.web.warn` | هذا البنر يظهر في الموقع فقط | هذا الإعلان يظهر في الموقع فقط. | glossary: الإعلان not بنر; full stop |

## Shared strings: added

Network states state the cause and the next step in one or two short sentences, neutral tone, no first-person plural. The slow-connection state is for a slow independent probe; the slow-server state is for a slow shop server while the connection is fine.

| Key | Text | Evidence rule |
|---|---|---|
| `net.slow_network` | اتصالك بالإنترنت بطيء. انتظر قليلًا أو جرّب شبكة أخرى. | independent probe RTT high (user's connection) |
| `net.slow_server` | خادم المتجر بطيء حاليًا واتصالك سليم. انتظر قليلًا ثم أعد المحاولة. | shop server slow, connection fine |
| `net.no_internet` | الشبكة متصلة لكن بلا إنترنت. تحقق من رصيد الباقة أو جرّب شبكة أخرى. | network connected, no internet (Wi-Fi without internet, finished data bundle) |
| `net.device_offline` | لا توجد شبكة على هاتفك. أوقف وضع الطيران أو فعّل بيانات الهاتف أو Wi-Fi. | no network interface (airplane mode, data and Wi-Fi off) |
| `net.server_down` | تعذّر الوصول إلى خادم المتجر، والمشكلة ليست في اتصالك. اطلب عبر واتساب أو تصفّح البيانات المحفوظة. | shop server unreachable, not the user's connection |
| `net.host_unreachable` | تعذّر الوصول إلى المتجر من هذه الشبكة، واتصالك بالإنترنت سليم. جرّب بيانات الهاتف، وتُعاد المحاولة تلقائيًا. | on Wi-Fi, internet works, nothing of ours reachable (dead IPv6 route, router DNS, filtering): try mobile data; retried automatically |
| `net.back_online` | عاد الاتصال. | connection restored |
| `net.age` | آخر تحديث قبل {age} | age chip, impersonal; {age} comes from ageLabel |
| `net.retry` | أعد المحاولة | action |
| `net.viewSaved` | عرض المحفوظ | action |
| `net.whatsapp` | راسلنا على واتساب | action (fixed phrase) |
| `order.verifying` | طلبك قيد التحقق ولن يُرسل مرتين. لا داعي لإعادة إرساله. | order being verified, never sent twice |
| `receipt.failed` | تعذّر رفع إشعار التحويل. الصورة محفوظة، أعد المحاولة أو أرسلها عبر واتساب. | receipt upload failed, photo kept |

## Shared strings: removed (superseded)

| Key | Old text | Replaced by |
|---|---|---|
| `net.offline` | لا يوجد اتصال بالشبكة. نعرض آخر بيانات محفوظة. | net.device_offline |
| `net.limited` | الشبكة متصلة لكن الإنترنت لا يعمل. جرّب بيانات الهاتف أو شبكة أخرى. | net.no_internet |
| `net.slow` | الاتصال بطيء. نواصل المحاولة. | net.slow_network |
| `net.lastUpdated` | آخر تحديث قبل {ago} | net.age (placeholder renamed `{ago}` -> `{age}`) |
| `net.serverBusy` | الخادم مشغول حاليًا. نعيد المحاولة تلقائيًا. | net.slow_server |

Call sites repointed (app, minimal; the network-state work replaces the logic): `lib/core/strings.dart` (netOffline -> net.device_offline, netLimited -> net.no_internet, netSlow -> net.slow_network, netServerBusy -> net.slow_server, lastUpdated passes `age`), `test/app_banner_test.dart`.

## In-place literals (outside the strings file)

Rewritten where they live because they are not (yet) shared keys. Reasons: `يرجى` and «لم نجد/نعتذر/سنرسل/نتواصل/نؤكد» removed (stiff or first-person plural); «البنر» -> «الإعلان» (glossary).

Count: 94 source lines rewritten.


### wex-web/src/api/client.js

- src/api/client.js:200: `throw apiErrorFromBody(envelope, response, 'انتهت صلاحية جلسة الدخول، يرجى تسجيل الدخول مجدداً', refreshId);` -> `throw apiErrorFromBody(envelope, response, 'انتهت صلاحية جلسة الدخول. سجّل الدخول مجدداً', refreshId);`
- src/api/client.js:205: `throw apiErrorFromBody(envelope, response, 'حدث خطأ مؤقت في الخادم، يرجى المحاولة لاحقاً', refreshId);` -> `throw apiErrorFromBody(envelope, response, 'حدث خطأ مؤقت في الخادم. أعد المحاولة لاحقاً', refreshId);`
- src/api/client.js:333: `throw new ApiError('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً', 401);` -> `throw new ApiError('انتهت صلاحية الجلسة. سجّل الدخول مجدداً', 401);`
- src/api/client.js:352: `throw apiErrorFromBody(null, response, 'حدث خطأ في الخادم، يرجى المحاولة لاحقاً', requestId);` -> `throw apiErrorFromBody(null, response, 'حدث خطأ في الخادم. أعد المحاولة لاحقاً', requestId);`
- src/api/client.js:359: `? 'حدث خطأ في الخادم، يرجى المحاولة لاحقاً'` -> `? 'حدث خطأ في الخادم. أعد المحاولة لاحقاً'`

### wex-web/src/api/errorMapper.js

- src/api/errorMapper.js:98: `return 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً';` -> `return 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً';`
- src/api/errorMapper.js:117: `return first && hasArabic(first) ? first : 'يرجى مراجعة الحقول المحددة';` -> `return first && hasArabic(first) ? first : 'راجع الحقول المحددة';`
- src/api/errorMapper.js:142: `return 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً';` -> `return 'انتهت صلاحية الجلسة. سجّل الدخول مجدداً';`
- src/api/errorMapper.js:152: `return context === 'upload' ? 'الملف المرفق ليس صورة صالحة، يرجى رفع صورة بصيغة JPG أو PNG أو WebP' : 'راجع الحقول المحددة';` -> `return context === 'upload' ? 'الملف المرفق ليس صورة صالحة. ارفع صورة بصيغة JPG أو PNG أو WebP' : 'راجع الحقول المحددة';`
- src/api/errorMapper.js:159: `return 'حدث خطأ في الخادم، يرجى المحاولة لاحقاً';` -> `return 'حدث خطأ في الخادم. أعد المحاولة لاحقاً';`
- src/api/errorMapper.js:161: `return 'تعذر الاتصال بالخادم، يرجى التحقق من اتصالك بالإنترنت';` -> `return 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت';`
- src/api/errorMapper.js:171: `message: 'تعذر الاتصال بالخادم، يرجى التحقق من اتصالك بالإنترنت',` -> `message: 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت',`
- src/api/errorMapper.js:178: `message: 'البيانات المرسلة غير صحيحة، يرجى مراجعة المدخلات',` -> `message: 'البيانات المرسلة غير صحيحة. راجع المدخلات',`
- src/api/errorMapper.js:185: `message: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً',` -> `message: 'انتهت صلاحية الجلسة. سجّل الدخول مجدداً',`
- src/api/errorMapper.js:227: `message: 'يرجى مراجعة الحقول المطلوبة والتأكد من صحة المدخلات',` -> `message: 'راجع الحقول المطلوبة وتأكد من صحة المدخلات',`
- src/api/errorMapper.js:236: `retryHint: 'يرجى الانتظار دقيقة واحدة قبل المحاولة مرة أخرى',` -> `retryHint: 'انتظر دقيقة واحدة قبل المحاولة مرة أخرى',`
- src/api/errorMapper.js:243: `retryHint: 'يرجى الانتظار والمحاولة بعد قليل',` -> `retryHint: 'انتظر ثم حاول بعد قليل',`
- src/api/errorMapper.js:250: `retryHint: 'يرجى إعادة المحاولة بعد لحظات',` -> `retryHint: 'أعد المحاولة بعد لحظات',`
- src/api/errorMapper.js:257: `retryHint: 'يرجى المحاولة بعد قليل',` -> `retryHint: 'أعد المحاولة بعد قليل',`
- src/api/errorMapper.js:271: `message: 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً',` -> `message: 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً',`
- src/api/errorMapper.js:333: `message: 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً',` -> `message: 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً',`

### wex-web/src/app/adminRoutes.js

- src/app/adminRoutes.js:141: `title: 'العروض والبنرات',` -> `title: 'العروض والإعلانات',`

### wex-web/src/components/auth/AuthSheet.jsx

- src/components/auth/AuthSheet.jsx:66: `setErrorMessage('خدمة تسجيل الدخول عبر Google غير مهيأة حالياً. يرجى المتابعة بالبريد الإلكتروني.');` -> `setErrorMessage('خدمة تسجيل الدخول عبر Google غير مهيأة حالياً. تابع بالبريد الإلكتروني.');`
- src/components/auth/AuthSheet.jsx:70: `setErrorMessage('تعذر الاتصال بخدمة Google. يرجى المحاولة لاحقاً أو استخدام البريد الإلكتروني.');` -> `setErrorMessage('تعذر الاتصال بخدمة Google. أعد المحاولة لاحقاً أو استخدم البريد الإلكتروني.');`
- src/components/auth/AuthSheet.jsx:79: `setErrorMessage('يرجى إدخال بريد إلكتروني صحيح');` -> `setErrorMessage('أدخل بريدًا إلكترونيًا صحيحًا');`
- src/components/auth/AuthSheet.jsx:200: `لنربط الطلب بحسابك ونرسل لك التحديثات.` -> `يرتبط الطلب بحسابك وتصلك التحديثات.`

### wex-web/src/components/common/ErrorBoundary.jsx

- src/components/common/ErrorBoundary.jsx:40: `نعتذر عن المشكلة. يمكنك إعادة تحميل الصفحة أو المحاولة مرة أخرى.` -> `حدثت مشكلة. أعد تحميل الصفحة أو حاول مرة أخرى.`

### wex-web/src/components/common/ErrorState.jsx

- src/components/common/ErrorState.jsx:8: `message = 'حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى.',` -> `message = 'حدث خطأ في الاتصال. أعد المحاولة مرة أخرى.',`
- src/components/common/ErrorState.jsx:14: `? 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً'` -> `? 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً'`

### wex-web/src/components/common/RouteGuard.jsx

- src/components/common/RouteGuard.jsx:56: `حسابك الحالي مسجل كعميل. يرجى العودة إلى واجهة المتجر للتسوق ومتابعة طلباتك.` -> `حسابك الحالي مسجل كعميل. عد إلى واجهة المتجر للتسوق ومتابعة طلباتك.`

### wex-web/src/components/policy/pageUi.js

- src/components/policy/pageUi.js:49: `askEmail: 'أدخل البريد الإلكتروني المرتبط بحسابك. سنرسل رمزًا إلى هذا البريد إن كان الحساب موجودًا.',` -> `askEmail: 'أدخل البريد الإلكتروني المرتبط بحسابك. يصل الرمز إلى هذا البريد إن كان الحساب موجودًا.',`

### wex-web/src/components/products/AlertButton.jsx

- src/components/products/AlertButton.jsx:43: `toast.success(isStock ? 'سنرسل إشعارًا عند توفر الجهاز.' : copy('product.alert.on'));` -> `toast.success(isStock ? 'يصلك إشعار عند توفر الجهاز.' : copy('product.alert.on'));`

### wex-web/src/components/store/NoResults.jsx

- src/components/store/NoResults.jsx:34: `description={query ? `لم نجد نتائج عن «${query}». تحقق من الكتابة أو جرّب كلمة أقصر.` : 'جرّب إزالة بعض عوامل التصفية أو تصفّح قسمًا آخر.'}` -> `description={query ? `لا توجد نتائج عن «${query}». تحقق من الكتابة أو جرّب كلمة أقصر.` : 'جرّب إزالة بعض عوامل التصفية أو تصفّح قسمًا آخر.'}`
- src/components/store/NoResults.jsx:44: `<p className={styles.askText}>لم تجد ما تبحث عنه؟ راسلنا على واتساب ونساعدك في إيجاد الجهاز المناسب.</p>` -> `<p className={styles.askText}>لم تجد ما تبحث عنه؟ راسلنا على واتساب، ويساعدك الدعم في إيجاد الجهاز المناسب.</p>`

### wex-web/src/content/admin.ar.js

- src/content/admin.ar.js:98: `rejectReasonRequired: 'يرجى اختيار أو كتابة سبب الرفض لإبلاغ العميل به',` -> `rejectReasonRequired: 'اختر أو اكتب سبب الرفض لإبلاغ العميل به',`
- src/content/admin.ar.js:222: `largeChangeWarning: 'تنبيه: التغيير المطلوب يتجاوز 10% من السعر الحالي. يرجى التأكد من الرقم.',` -> `largeChangeWarning: 'تنبيه: التغيير المطلوب يتجاوز 10% من السعر الحالي. تأكد من الرقم.',`
- src/content/admin.ar.js:332: `emptyDesc: 'يرجى إضافة حساب بنكي واحد على الأقل ليتمكن العملاء من سداد قيمة الطلبات.',` -> `emptyDesc: 'أضف حسابًا بنكيًا واحدًا على الأقل ليتمكن العملاء من سداد قيمة الطلبات.',`
- src/content/admin.ar.js:337: `validationError: 'يرجى ملء جميع الحقول المطلوبة (اسم البنك، اسم صاحب الحساب، رقم الحساب)',` -> `validationError: 'املأ جميع الحقول المطلوبة (اسم البنك، اسم صاحب الحساب، رقم الحساب)',`
- src/content/admin.ar.js:370: `validationError: 'يرجى إدخال عنوان الإعلان ونص الرسالة',` -> `validationError: 'أدخل عنوان الإعلان ونص الرسالة',`
- src/content/admin.ar.js:424: `validationError: 'يرجى إدخال معرّف القسم وعنوانه',` -> `validationError: 'أدخل معرّف القسم وعنوانه',`
- src/content/admin.ar.js:445: `validationError: 'يرجى كتابة عنوان الصفحة ومحتواها',` -> `validationError: 'اكتب عنوان الصفحة ومحتواها',`

### wex-web/src/content/ar.js

- src/content/ar.js:214: `priceNoticeText: 'السعر قابل للتغيير حتى تأكيد الطلب.',` -> `priceNoticeText: 'قد يتغير السعر قبل إتمام الطلب.',`
- src/content/ar.js:283: `phoneHelperText: 'نتواصل معك على هذا الرقم بشأن طلبك.',` -> `phoneHelperText: 'يتواصل المتجر معك على هذا الرقم بشأن طلبك.',`
- src/content/ar.js:294: `validationPhoneRequired: 'يرجى إدخال رقم هاتف سوداني صحيح (09 أو 01).',` -> `validationPhoneRequired: 'أدخل رقم هاتف سودانيًا صحيحًا (09 أو 01).',`
- src/content/ar.js:294: `validationAddressRequired: 'يرجى إدخال تفاصيل العنوان.',` -> `validationAddressRequired: 'أدخل تفاصيل العنوان.',`
- src/content/ar.js:294: `validationZoneRequired: 'يرجى اختيار منطقة التوصيل.',` -> `validationZoneRequired: 'اختر منطقة التوصيل.',`
- src/content/ar.js:298: `authSheetDesc: 'لنربط الطلب بحسابك ونرسل لك التحديثات.',` -> `authSheetDesc: 'يرتبط الطلب بحسابك وتصلك التحديثات.',`
- src/content/ar.js:405: `defaultMessage: 'استقبال الطلبات متوقف مؤقتًا، نعتذر عن ذلك.',` -> `defaultMessage: 'استقبال الطلبات متوقف مؤقتًا. حاول لاحقًا.',`
- src/content/ar.js:514: `priceNotice: 'السعر قابل للتغيير حتى تأكيد الطلب.',` -> `priceNotice: 'قد يتغير السعر قبل إتمام الطلب.',`
- src/content/ar.js:537: `invalidEmail: 'يرجى إدخال عنوان بريد إلكتروني صحيح.',` -> `invalidEmail: 'أدخل عنوان بريد إلكتروني صحيحًا.',`
- src/content/ar.js:664: `'غير مصرح': 'يرجى تسجيل الدخول للمتابعة.',` -> `'غير مصرح': 'سجّل الدخول للمتابعة.',`

### wex-web/src/content/common/errors.js

- src/content/common/errors.js:8: `genericDesc: 'حدث خطأ أثناء معالجة طلبك، يرجى المحاولة مرة أخرى.',` -> `genericDesc: 'حدث خطأ أثناء معالجة طلبك. أعد المحاولة مرة أخرى.',`
- src/content/common/errors.js:10: `networkDesc: 'يرجى التحقق من اتصالك بالإنترنت ثم إعادة المحاولة.',` -> `networkDesc: 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة.',`
- src/content/common/errors.js:22: `invalidEmail: 'يرجى إدخال بريد إلكتروني صالح',` -> `invalidEmail: 'أدخل بريدًا إلكترونيًا صالحًا',`
- src/content/common/errors.js:22: `invalidSudanPhone: 'أدخل رقم هاتف سوداني صحيح من 10 أرقام يبدأ بالرقم 09 أو 01',` -> `invalidSudanPhone: 'أدخل رقم هاتف سودانيًا صحيحًا من 10 أرقام يبدأ بالرقم 09 أو 01',`
- src/content/common/errors.js:22: `invalidAmount: 'يرجى إدخال مبلغ صالح',` -> `invalidAmount: 'أدخل مبلغًا صالحًا',`

### wex-web/src/features/orders/orderLogic.js

- src/features/orders/orderLogic.js:210: `if (order?.status === 'completed') add('thanks', 'شكر بعد التسليم', `${hello} شكراً لتسوقك معنا. تم تسليم ${noun(order)}.`);` -> `if (order?.status === 'completed') add('thanks', 'شكر بعد التسليم', `${hello} وصل ${noun(order)}. شكرًا لك.`);`

### wex-web/src/pages/admin/AdminBrandsPage.jsx

- src/pages/admin/AdminBrandsPage.jsx:44: `setError(err.message \|\| 'تعذر الاتصال بالخادم. يرجى إعادة المحاولة.');` -> `setError(err.message \|\| 'تعذر الاتصال بالخادم. أعد المحاولة.');`
- src/pages/admin/AdminBrandsPage.jsx:86: `toastError('يرجى إدخال اسم الماركة');` -> `toastError('أدخل اسم الماركة');`

### wex-web/src/pages/admin/AdminCategoriesPage.jsx

- src/pages/admin/AdminCategoriesPage.jsx:46: `setError(err.message \|\| 'تعذر الاتصال بالخادم. يرجى إعادة المحاولة.');` -> `setError(err.message \|\| 'تعذر الاتصال بالخادم. أعد المحاولة.');`
- src/pages/admin/AdminCategoriesPage.jsx:92: `toastError('يرجى إدخال اسم الفئة بالعربية');` -> `toastError('أدخل اسم الفئة بالعربية');`

### wex-web/src/pages/admin/AdminDashboardPage.jsx

- src/pages/admin/AdminDashboardPage.jsx:153: `toastError('يرجى إدخال سعر صرف صحيح');` -> `toastError('أدخل سعر صرف صحيحًا');`

### wex-web/src/pages/admin/AdminPaymentAccountsPage.jsx

- src/pages/admin/AdminPaymentAccountsPage.jsx:118: `toastError('يرجى ملء جميع الحقول المطلوبة (اسم البنك، صاحب الحساب، رقم الحساب)');` -> `toastError('املأ جميع الحقول المطلوبة (اسم البنك، صاحب الحساب، رقم الحساب)');`
- src/pages/admin/AdminPaymentAccountsPage.jsx:483: `placeholder="مثال: يرجى كتابة رقم الطلب في خانة الغرض"` -> `placeholder="مثال: اكتب رقم الطلب في خانة الغرض"`

### wex-web/src/pages/admin/AdminPromotionsPage.jsx

- src/pages/admin/AdminPromotionsPage.jsx:58: `<h1 className={styles.title}>العروض والبنرات</h1>` -> `<h1 className={styles.title}>العروض والإعلانات</h1>`
- src/pages/admin/AdminPromotionsPage.jsx:58: `<p className={styles.sub}>بنرات الصفحة الرئيسية والمتجر والسلة: جدولة، معاينة، وإحصاءات النقرات.</p>` -> `<p className={styles.sub}>إعلانات الصفحة الرئيسية والمتجر والسلة: جدولة، معاينة، وإحصاءات النقرات.</p>`
- src/pages/admin/AdminPromotionsPage.jsx:124: `message={`سيُحذف البنر «${toDelete?.title \|\| ''}» نهائياً من ${PLACEMENTS.find((x) => x.value === toDelete?.placement)?.label \|\| 'مكانه'}، وتُحذف إحصاءاته. ` -> `message={`سيُحذف الإعلان «${toDelete?.title \|\| ''}» نهائياً من ${PLACEMENTS.find((x) => x.value === toDelete?.placement)?.label \|\| 'مكانه'}، وتُحذف إحصاءاته`

### wex-web/src/pages/admin/AdminRatesPage.jsx

- src/pages/admin/AdminRatesPage.jsx:88: `toastError('يرجى إدخال سعر صرف صحيح أكبر من الصفر');` -> `toastError('أدخل سعر صرف صحيحًا أكبر من الصفر');`

### wex-web/src/pages/admin/AdminShippingZonesPage.jsx

- src/pages/admin/AdminShippingZonesPage.jsx:105: `toastError('يرجى إدخال اسم الولاية أو المنطقة');` -> `toastError('أدخل اسم الولاية أو المنطقة');`

### wex-web/src/pages/admin/promotions/promoLogic.js

- src/pages/admin/promotions/promoLogic.js:5: `{ value: 'home_hero', label: 'الرئيسية: بنر رئيسي' },` -> `{ value: 'home_hero', label: 'الرئيسية: إعلان رئيسي' },`

### wex-web/src/pages/auth/LoginPage.jsx

- src/pages/auth/LoginPage.jsx:186: `setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');` -> `setErrorMsg('أدخل بريدًا إلكترونيًا صحيحًا');`
- src/pages/auth/LoginPage.jsx:207: `'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت.';` -> `'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت.';`
- src/pages/auth/LoginPage.jsx:381: `سنرسل رمز تحقق مكون من 6 أرقام (بدون كلمة مرور)` -> `يصلك رمز تحقق من 6 أرقام (بدون كلمة مرور)`

### wex-web/src/pages/auth/VerifyOtpPage.jsx

- src/pages/auth/VerifyOtpPage.jsx:71: `setErrorMsg('البريد الإلكتروني مفقود. يرجى العودة لصفحة تسجيل الدخول.');` -> `setErrorMsg('البريد الإلكتروني مفقود. عد لصفحة تسجيل الدخول.');`
- src/pages/auth/VerifyOtpPage.jsx:75: `setErrorMsg('يرجى إدخال رمز التحقق المكون من 6 أرقام');` -> `setErrorMsg('أدخل رمز التحقق المكون من 6 أرقام');`
- src/pages/auth/VerifyOtpPage.jsx:120: `toastError('تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت.');` -> `toastError('تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت.');`

### wex-web/src/pages/store/AccountPage.jsx

- src/pages/store/AccountPage.jsx:211: `errs.phone = 'يرجى إدخال رقم هاتف سوداني صحيح (09 أو 01 يتبعه 8 أرقام)';` -> `errs.phone = 'أدخل رقم هاتف سودانيًا صحيحًا (09 أو 01 يتبعه 8 أرقام)';`

### wex-web/src/pages/store/CartPage.jsx

- src/pages/store/CartPage.jsx:282: `السعر قابل للتغيير حتى تأكيد الطلب.` -> `قد يتغير السعر قبل إتمام الطلب.`

### wex-web/src/pages/store/CheckoutPage.jsx

- src/pages/store/CheckoutPage.jsx:462: `<span id="checkout-phone-helper" className={styles.fieldHelper}>نتواصل معك على هذا الرقم بشأن طلبك.</span>` -> `<span id="checkout-phone-helper" className={styles.fieldHelper}>يتواصل المتجر معك على هذا الرقم بشأن طلبك.</span>`

### wex-web/src/pages/store/OrderDetailPage.jsx

- src/pages/store/OrderDetailPage.jsx:676: `<p className={styles.rejectedActionText}>يرجى إرفاق إشعار بديل أدناه لمراجعة الطلب.</p>` -> `<p className={styles.rejectedActionText}>أرفق إشعارًا بديلًا أدناه لمراجعة الطلب.</p>`

### wex-web/src/pages/store/ProductDetailPage.jsx

- src/pages/store/ProductDetailPage.jsx:199: `description="لم نجد هذا الجهاز. ربما بيع أو أن الرابط غير صحيح."` -> `description="هذا الجهاز غير موجود. ربما بيع أو أن الرابط غير صحيح."`

### wex-web/src/utils/orderState.js

- src/utils/orderState.js:86: `message: latestProof?.review_note \|\| order.rejection_reason \|\| 'تم رفض إشعار التحويل. يرجى رفع إشعار جديد صالح.',` -> `message: latestProof?.review_note \|\| order.rejection_reason \|\| 'تم رفض إشعار التحويل. ارفع إشعارًا جديدًا صالحًا.',`
- src/utils/orderState.js:100: `message: 'يرجى تحويل المبلغ ورفع إشعار التحويل قبل انتهاء المهلة.',` -> `message: 'حوّل المبلغ وارفع إشعار التحويل قبل انتهاء المهلة.',`
- src/utils/orderState.js:127: `message = 'تم تسليم الطلب بنجاح. شكراً لتسوقك معنا.';` -> `message = 'تم التسليم. شكرًا لطلبك.';`
- src/utils/orderState.js:185: `message: latestProof?.review_note \|\| order.rejection_reason \|\| 'تم رفض إشعار التحويل. يرجى رفع إشعار جديد صالح.',` -> `message: latestProof?.review_note \|\| order.rejection_reason \|\| 'تم رفض إشعار التحويل. ارفع إشعارًا جديدًا صالحًا.',`
- src/utils/orderState.js:199: `message: 'يرجى تحويل المبلغ ورفع إشعار التحويل قبل انتهاء المهلة.',` -> `message: 'حوّل المبلغ وارفع إشعار التحويل قبل انتهاء المهلة.',`
- src/utils/orderState.js:255: `message: 'تم تسليم الطلب بنجاح. شكراً لتسوقك معنا.',` -> `message: 'تم التسليم. شكرًا لطلبك.',`

### wex-web/src/utils/shopSettings.js

- src/utils/shopSettings.js:10: `orders_disabled_message: 'استقبال الطلبات متوقف مؤقتًا، نعتذر عن ذلك.',` -> `orders_disabled_message: 'استقبال الطلبات متوقف مؤقتًا. حاول لاحقًا.',`

### wex-app/lib/core/strings.dart

- lib/core/strings.dart:27: `'راسلنا على واتساب ونساعدك في إيجاد الجهاز المناسب.';` -> `'راسلنا على واتساب، ويساعدك الدعم في إيجاد الجهاز المناسب.';`
- lib/core/strings.dart:51: `static const priceMayChange = 'السعر قابل للتغيير حتى تأكيد الطلب.';` -> `static const priceMayChange = 'قد يتغير السعر قبل إتمام الطلب.';`
- lib/core/strings.dart:92: `static const underReview = 'إشعارك قيد المراجعة، نؤكد الطلب بعد التحقق.';` -> `static const underReview = 'إشعارك قيد المراجعة. يتأكد طلبك بعد التحقق منه.';`
- lib/core/strings.dart:218: `static const invalidPhone = 'أدخل رقم هاتف سوداني صحيح، مثل 0912345678';` -> `static const invalidPhone = 'أدخل رقم هاتف سودانيًا صحيحًا، مثل 0912345678';`
- lib/core/strings.dart:304: `static const failNotFound = 'لم نجد ما طلبته.';` -> `static const failNotFound = 'تعذّر العثور على ما طلبته.';`

### wex-app/lib/features/orders/presentation/order_detail_screen.dart

- lib/features/orders/presentation/order_detail_screen.dart:204: `const _Note('إشعارك قيد المراجعة، نؤكد الطلب بعد التحقق.'),` -> `const _Note('إشعارك قيد المراجعة. يتأكد طلبك بعد التحقق منه.'),`

## Tests updated

`src/__tests__/errorMapper.test.js`, `cart-checkout.test.jsx`, `cart-checkout-rescue.test.jsx`, `admin-nav.test.js`, `request-reference.test.jsx`, `toast-system.test.jsx`, `catalog-rescue.test.jsx`, `home-rescue.test.jsx`, `banner-source-contract.test.jsx`, `plural.test.js` (key count 140, notify.paid), new `copy-voice-lint.test.js`; app: `test/app_banner_test.dart`, `app_toast_test.dart`, `request_meta_test.dart`, `c3/price_note_test.dart`.

## Gaps (not done, listed on purpose)

- **Passive «تم/يتم» at string start**: closed in the passive rewrite round (see the section below). `tools/copy_passive_baseline.txt` and its loader are deleted; the rule fails on any passive start with no exceptions except the status names.
- **wex-api**: the shared lint reports 0 FAILs for the API paths now (checked in `copy-voice-lint.test.js` when the sibling repo exists).
- The price note literals in `src/content/ar.js`, `CartPage.jsx` and app `Ar.priceMayChange` now match `product.priceNote.short`.
- API reason text «متوقف: فعّل البنر ليظهر» (promotions visibility reason) still says «البنر»; it lives in the API.
- About 4,100 lines with Arabic remain in `src/content`, `src/pages`, `src/components` and app `lib`: they pass the lint; they were NOT moved into `strings.ar.json` (not cheap or safe in one pass; the app `Ar` class holds many constants).
- Legal policy pages are DB content and were not changed.

## Passive rewrite round (no baseline)

Rule: results and short active forms; no «تم/يتم» start, no first-person plural, no «بنجاح» filler. One pattern for every toast: the result as a short sentence with the participle form of the verb («حُفظت الإعدادات»، «نُسخ»، «أُلغي الطلب»); «وصل ...» for things that arrive («وصل طلبك»، «وصل رمز التحقق»). Cart stays «أُضيف إلى السلة» (key `cart.added`, no first person).

Counts: the lint reported **251** passive-start findings once the baseline was removed (226 web, 25 app; the old baseline had 243 lines). All 251 are rewritten, plus 7 «أرسلنا» (4 web, 3 app; the plural rule now includes «أرسلنا») and 4 mid-string passives in orderLogic, emailLogic, ExportFlow and pageUi. Order label «خرج للتوصيل» -> «قيد التوصيل» in 9 web places (API commit a4348ad serves it; the app already had it).

| Before | After | Reason |
|---|---|---|
| تم إرسال عدد كبير من الطلبات خلال فترة قصيرة | أُرسلت طلبات كثيرة في وقت قصير | passive start / filler «بنجاح» |
| تم تسجيل طلب حذف الحساب | سُجّل طلب حذف الحساب | passive start / filler «بنجاح» |
| تم إلغاء طلب الحذف | أُلغي طلب الحذف | passive start / filler «بنجاح» |
| تم تنزيل بياناتك | نُزّلت بياناتك | passive start / filler «بنجاح» |
| تم إيقاف الإشعارات الفورية على مستوى المتجر | أُوقفت الإشعارات الفورية للمتجر | passive start / filler «بنجاح» |
| تم تفعيل الإشعارات الفورية على مستوى المتجر | فُعّلت الإشعارات الفورية للمتجر | passive start / filler «بنجاح» |
| تم إيقاف الإشعارات على هذا الجهاز | أُوقفت الإشعارات على هذا الجهاز | passive start / filler «بنجاح» |
| تم تفعيل الإشعارات على هذا الجهاز | فُعّلت الإشعارات على هذا الجهاز | passive start / filler «بنجاح» |
| تم إرسال الإشعار التجريبي | وصل الإشعار التجريبي | passive start / filler «بنجاح» |
| تم إرسال الإشعار الجماعي | وصل الإشعار الجماعي | passive start / filler «بنجاح» |
| تم الإرسال (7 أيام) | مُرسل (7 أيام) | passive start / filler «بنجاح» |
| تم الإرسال | أُرسل | passive start / filler «بنجاح» |
| تم التخطي | مُتخطّى | passive start / filler «بنجاح» |
| تم رفع الصور وضغطها بنجاح | رُفعت الصور وضُغطت | passive start / filler «بنجاح» |
| تم رفع الصورة | رُفعت الصورة | passive start / filler «بنجاح» |
| تم رفع إشعار التحويل بنجاح | رُفع إشعار التحويل | passive start / filler «بنجاح» |
| تم رفع | رُفع | passive start / filler «بنجاح» |
| تم تعيين الصورة كصورة رئيسية | صارت الصورة رئيسية | passive start / filler «بنجاح» |
| تم حذف الصورة | حُذفت الصورة | passive start / filler «بنجاح» |
| تم تحديث النص البديل | حُدّث النص البديل | passive start / filler «بنجاح» |
| تم تحديث اللوحة. | صدر تحديث للوحة. | passive start / filler «بنجاح» |
| تم إرسال رمز التحقق إلى بريدك الإلكتروني | وصل رمز التحقق إلى بريدك الإلكتروني | passive start / filler «بنجاح» |
| تم إرسال رمز التحقق | وصل رمز التحقق | passive start / filler «بنجاح» |
| تم إرسال رمز تحقق جديد | وصل رمز تحقق جديد | passive start / filler «بنجاح» |
| تم إرسال رمز جديد | وصل رمز جديد | passive start / filler «بنجاح» |
| تم تسجيل الدخول بنجاح | سُجّل دخولك | passive start / filler «بنجاح» |
| تم تسجيل الخروج بنجاح | سُجّل خروجك | passive start / filler «بنجاح» |
| تم النسخ، إخفاء | نُسخ، إخفاء | passive start / filler «بنجاح» |
| تم النسخ | نُسخ | passive start / filler «بنجاح» |
| تم نسخ ملخص الطلب إلى الحافظة | نُسخ ملخص الطلب | passive start / filler «بنجاح» |
| تم نسخ ملخص الطلب | نُسخ ملخص الطلب | passive start / filler «بنجاح» |
| تم نسخ المبلغ | نُسخ المبلغ | passive start / filler «بنجاح» |
| تم نسخ رقم الحساب | نُسخ رقم الحساب | passive start / filler «بنجاح» |
| تم نسخ الرابط | نُسخ الرابط | passive start / filler «بنجاح» |
| تم نسخ العرض | نُسخ العرض | passive start / filler «بنجاح» |
| تم نسخ المنتج بنجاح كمسودة | نُسخ الجهاز كمسودة | passive start / filler «بنجاح» |
| تم الإنشاء: | تاريخ الإنشاء: | passive start / filler «بنجاح» |
| تم رفض الإذن من المتصفح. يمكنك تفعيله لاحقاً | رفض المتصفح الإذن. يمكنك تفعيله لاحقًا | passive start / filler «بنجاح» |
| تم استلام الطلب | وصل طلبك | passive start / filler «بنجاح» |
| تم شراء {product} | اشتُري {product} | passive start / filler «بنجاح» |
| تم شراء | اشتُري | passive start / filler «بنجاح» |
| تم تدقيق واعتماد كافة التحويلات البنكية المستلمة حتى الآن. | دُققت كل التحويلات البنكية واعتُمدت حتى الآن. | passive start / filler «بنجاح» |
| تم التحويل إلى حساب غير مخصص للمتجر | التحويل إلى حساب غير مخصص للمتجر | passive start / filler «بنجاح» |
| تم تحديث المخزون بنجاح | حُدّث المخزون | passive start / filler «بنجاح» |
| تم حفظ الإعدادات بنجاح | حُفظت الإعدادات | passive start / filler «بنجاح» |
| تم تحديث ترتيب الحسابات بنجاح | حُدّث ترتيب الحسابات | passive start / filler «بنجاح» |
| تم تحديث ترتيب الحسابات | حُدّث ترتيب الحسابات | passive start / filler «بنجاح» |
| تم تغيير حالة تفعيل الحساب | تغيّرت حالة الحساب | passive start / filler «بنجاح» |
| تم حفظ بيانات الحساب بنجاح | حُفظت بيانات الحساب | passive start / filler «بنجاح» |
| تم حذف الحساب البنكي بنجاح | حُذف الحساب البنكي | passive start / filler «بنجاح» |
| تم حفظ الإعلان بنجاح | حُفظ الإعلان | passive start / filler «بنجاح» |
| تم تغيير حالة تفعيل الإعلان | تغيّرت حالة الإعلان | passive start / filler «بنجاح» |
| تم حذف الإعلان بنجاح | حُذف الإعلان | passive start / filler «بنجاح» |
| تم تحديث حالة ظهور الطلب في الشريط | تغيّر ظهور الطلب في الشريط | passive start / filler «بنجاح» |
| تم تحديث حالة شريط المشتريات الأخيرة بنجاح | تغيّرت حالة شريط المشتريات الأخيرة | passive start / filler «بنجاح» |
| تم حفظ القسم بنجاح | حُفظ القسم | passive start / filler «بنجاح» |
| تم حذف القسم بنجاح | حُذف القسم | passive start / filler «بنجاح» |
| تم حفظ نص الصفحة بنجاح | حُفظ نص الصفحة | passive start / filler «بنجاح» |
| تم التحديث بنجاح | حُدّث | passive start / filler «بنجاح» |
| تم حفظ العنوان بنجاح | حُفظ العنوان | passive start / filler «بنجاح» |
| تم تحديث البيانات بنجاح | حُدّثت البيانات | passive start / filler «بنجاح» |
| تم إنشاء الطلب بنجاح | أُنشئ الطلب | passive start / filler «بنجاح» |
| تم تسجيل الطلب وتثبيت السعر بنجاح. | سُجّل الطلب وثُبّت السعر. | passive start / filler «بنجاح» |
| تم إلغاء الطلب بنجاح | أُلغي الطلب | passive start / filler «بنجاح» |
| تم الحفظ | حُفظ | passive start / filler «بنجاح» |
| تم إفراغ قائمة الأجهزة المفضلة | أُفرغت قائمة الأجهزة المفضلة | passive start / filler «بنجاح» |
| تم نقل الجهاز إلى سلة المشتريات | نُقل الجهاز إلى السلة | passive start / filler «بنجاح» |
| تم نقل | نُقل | passive start / filler «بنجاح» |
| تم التراجع عن التغيير | أُلغي التغيير | passive start / filler «بنجاح» |
| تم تشغيل البريد الإلكتروني | شُغّل البريد الإلكتروني | passive start / filler «بنجاح» |
| تم إيقاف البريد الإلكتروني | أُوقف البريد الإلكتروني | passive start / filler «بنجاح» |
| تم حفظ الإعداد | حُفظ الإعداد | passive start / filler «بنجاح» |
| تم تصدير | صُدّر | passive start / filler «بنجاح» |
| تم الرفع | رُفعت | passive start / filler «بنجاح» |
| تم تجاهل ملف ليس صورة | لم يُقبل ملف ليس صورة | passive start / filler «بنجاح» |
| تم تجاهل ملفات ليست صوراً | لم تُقبل ملفات ليست صورًا | passive start / filler «بنجاح» |
| تم تجاهل | لم تُقبل | passive start / filler «بنجاح» |
| تم حفظ وصف الصورة | حُفظ وصف الصورة | passive start / filler «بنجاح» |
| تم تحديد | حُدّد | passive start / filler «بنجاح» |
| تم رفض الإشعار. بانتظار إشعار جديد | رُفض الإشعار. بانتظار إشعار جديد | passive start / filler «بنجاح» |
| تم إنشاء الطلب. ارفع | أُنشئ الطلب. ارفع | passive start / filler «بنجاح» |
| تم إنشاء الطلب | أُنشئ الطلب | passive start / filler «بنجاح» |
| تم تأكيد الدفع بنجاح. | تأكد الدفع. | passive start / filler «بنجاح» |
| تم تأكيد الدفع | تأكد الدفع | passive start / filler «بنجاح» |
| تم حفظ إعدادات تحديث التطبيق. | حُفظت إعدادات تحديث التطبيق. | passive start / filler «بنجاح» |
| تم التراجع جزئياً. تعذر التراجع عن | أُلغي بعض التغييرات فقط. تعذر إلغاء | passive start / filler «بنجاح» |
| تم التراجع. | أُلغي التغيير. | passive start / filler «بنجاح» |
| تم حفظ ساعات العمل. | حُفظت ساعات العمل. | passive start / filler «بنجاح» |
| تم حفظ مدد الاحتفاظ بالبيانات. | حُفظت مدد الاحتفاظ بالبيانات. | passive start / filler «بنجاح» |
| تم حفظ حساب المراجعة. | حُفظ حساب المراجعة. | passive start / filler «بنجاح» |
| تم حفظ نقاط الثقة. | حُفظت نقاط الثقة. | passive start / filler «بنجاح» |
| تم تحديث الإعلان بنجاح | حُدّث الإعلان | passive start / filler «بنجاح» |
| تم إنشاء الإعلان بنجاح | أُنشئ الإعلان | passive start / filler «بنجاح» |
| تم إيقاف الإعلان | أُوقف الإعلان | passive start / filler «بنجاح» |
| تم تفعيل الإعلان | فُعّل الإعلان | passive start / filler «بنجاح» |
| تم تحديث الماركة بنجاح | حُدّثت الماركة | passive start / filler «بنجاح» |
| تم حذف الماركة بنجاح | حُذفت الماركة | passive start / filler «بنجاح» |
| تم تحديث الفئة بنجاح | حُدّثت الفئة | passive start / filler «بنجاح» |
| تم حذف الفئة بنجاح | حُذفت الفئة | passive start / filler «بنجاح» |
| تم حفظ القسيمة. | حُفظت القسيمة. | passive start / filler «بنجاح» |
| تم إيقاف القسيمة. | أُوقفت القسيمة. | passive start / filler «بنجاح» |
| تم تفعيل القسيمة. | فُعّلت القسيمة. | passive start / filler «بنجاح» |
| تم حذف القسيمة. | حُذفت القسيمة. | passive start / filler «بنجاح» |
| تم تحديث سعر الصرف بنجاح | حُدّث سعر الصرف | passive start / filler «بنجاح» |
| تم التدقيق بالكامل | لا شيء ينتظر التدقيق | passive start / filler «بنجاح» |
| تم تحديث القسم بنجاح | حُدّث القسم | passive start / filler «بنجاح» |
| تم إخفاء القسم | أُخفي القسم | passive start / filler «بنجاح» |
| تم تفعيل القسم | فُعّل القسم | passive start / filler «بنجاح» |
| تم تحديث ترتيب الأقسام | حُدّث ترتيب الأقسام | passive start / filler «بنجاح» |
| تم تحديث حالة الطلب: | تغيّرت حالة الطلب: | passive start / filler «بنجاح» |
| تم تمديد تثبيت السعر | مُدّد تثبيت السعر | passive start / filler «بنجاح» |
| تم اعتماد التحويل وتأكيد الطلب | اعتُمد التحويل وتأكد الطلب | passive start / filler «بنجاح» |
| تم رفض التحويل | رُفض التحويل | passive start / filler «بنجاح» |
| تم التصدير لكن تعذر تسجيله | صُدّر الملف لكن تعذر تسجيله | passive start / filler «بنجاح» |
| تم تحديث بيانات الحساب البنكي بنجاح | حُدّثت بيانات الحساب البنكي | passive start / filler «بنجاح» |
| تم تعطيل الحساب مؤقتاً | عُطّل الحساب مؤقتًا | passive start / filler «بنجاح» |
| تم تفعيل الحساب لاستقبال التحويلات | فُعّل الحساب لاستقبال التحويلات | passive start / filler «بنجاح» |
| تم حفظ تعليمات الدفع العامة بنجاح | حُفظت تعليمات الدفع العامة | passive start / filler «بنجاح» |
| تم اعتماد تحويل الطلب | اعتُمد تحويل الطلب | passive start / filler «بنجاح» |
| تم رفض إشعار الطلب | رُفض إشعار الطلب | passive start / filler «بنجاح» |
| وإبلاغ العميل | وأُبلغ العميل | passive start / filler «بنجاح» |
| تم تعليم الصورة للحذف عند الحفظ | عُلّمت الصورة للحذف عند الحفظ | passive start / filler «بنجاح» |
| تم تفعيل عرض الجهاز في المتجر | فُعّل عرض الجهاز في المتجر | passive start / filler «بنجاح» |
| تم إخفاء الجهاز من المتجر | أُخفي الجهاز من المتجر | passive start / filler «بنجاح» |
| تم تمييز الجهاز بالواجهة الرئيسية | مُيّز الجهاز في الواجهة الرئيسية | passive start / filler «بنجاح» |
| تم إلغاء تمييز الجهاز من الواجهة | أُلغي تمييز الجهاز في الواجهة | passive start / filler «بنجاح» |
| تم تنفيذ | نُفّذ | passive start / filler «بنجاح» |
| تم تحديث سعر المنتجات المحددة | حُدّث سعر الأجهزة المحددة | passive start / filler «بنجاح» |
| تم نشر الأجهزة المحددة | نُشرت الأجهزة المحددة | passive start / filler «بنجاح» |
| تم إخفاء الأجهزة المحددة | أُخفيت الأجهزة المحددة | passive start / filler «بنجاح» |
| تم حفظ العرض | حُفظ العرض | passive start / filler «بنجاح» |
| تم تغيير الترتيب | تغيّر الترتيب | passive start / filler «بنجاح» |
| تم إيقاف العرض | أُوقف العرض | passive start / filler «بنجاح» |
| تم تفعيل العرض | فُعّل العرض | passive start / filler «بنجاح» |
| تم حذف العرض | حُذف العرض | passive start / filler «بنجاح» |
| تم تحديث سعر الصرف وتحديث أسعار المتجر فوراً | حُدّث سعر الصرف وأسعار المتجر فورًا | passive start / filler «بنجاح» |
| يتم تطبيقه فوراً | يُطبَّق فورًا | passive start / filler «بنجاح» |
| تم تفعيل شريط المشتريات الأخيرة في المتجر | فُعّل شريط المشتريات الأخيرة في المتجر | passive start / filler «بنجاح» |
| تم تعطيل شريط المشتريات الأخيرة | عُطّل شريط المشتريات الأخيرة | passive start / filler «بنجاح» |
| تم إخفاء هذا الطلب من شريط المشتريات | أُخفي هذا الطلب من شريط المشتريات | passive start / filler «بنجاح» |
| تم إظهار هذا الطلب في شريط المشتريات | أُظهر هذا الطلب في شريط المشتريات | passive start / filler «بنجاح» |
| تم حفظ معلومات المتجر والتواصل بنجاح | حُفظت معلومات المتجر والتواصل | passive start / filler «بنجاح» |
| تم حفظ نصوص الاستلام والسياسات بنجاح | حُفظت نصوص الاستلام والسياسات | passive start / filler «بنجاح» |
| تم حفظ بيانات حساب بنكك بنجاح | حُفظت بيانات حساب بنكك | passive start / filler «بنجاح» |
| تم تفعيل استقبال الطلبات. | فُعّل استقبال الطلبات. | passive start / filler «بنجاح» |
| تم إيقاف استقبال الطلبات. | أُوقف استقبال الطلبات. | passive start / filler «بنجاح» |
| تم حفظ حالة استقبال الطلبات بنجاح | حُفظت حالة استقبال الطلبات | passive start / filler «بنجاح» |
| تم حفظ تفضيلات التشغيل والتسعير بنجاح | حُفظت تفضيلات التشغيل والتسعير | passive start / filler «بنجاح» |
| تم حفظ الحالة | حُفظت الحالة | passive start / filler «بنجاح» |
| تم حفظ التعديلات | حُفظت التعديلات | passive start / filler «بنجاح» |
| تم حفظ السياسات | حُفظت السياسات | passive start / filler «بنجاح» |
| تم تفعيل منطقة التوصيل | فُعّلت منطقة التوصيل | passive start / filler «بنجاح» |
| تم إيقاف منطقة التوصيل | أُوقفت منطقة التوصيل | passive start / filler «بنجاح» |
| تم تحديث منطقة التوصيل بنجاح | حُدّثت منطقة التوصيل | passive start / filler «بنجاح» |
| تم حذف منطقة التوصيل بنجاح | حُذفت منطقة التوصيل | passive start / filler «بنجاح» |
| تم إخفاء الحقل | أُخفي الحقل | passive start / filler «بنجاح» |
| تم إظهار الحقل | أُظهر الحقل | passive start / filler «بنجاح» |
| تم حفظ الحقل | حُفظ الحقل | passive start / filler «بنجاح» |
| تم إخفاء النوع | أُخفي النوع | passive start / filler «بنجاح» |
| تم إظهار النوع | أُظهر النوع | passive start / filler «بنجاح» |
| تم حذف الحقل | حُذف الحقل | passive start / filler «بنجاح» |
| تم تحديث دور المستخدم بنجاح | حُدّث دور المستخدم | passive start / filler «بنجاح» |
| تم تنشيط الحساب بنجاح | نُشّط الحساب | passive start / filler «بنجاح» |
| تم تعطيل الحساب | عُطّل الحساب | passive start / filler «بنجاح» |
| تم إنشاء الصفحة | أُنشئت الصفحة | passive start / filler «بنجاح» |
| تم حفظ الصفحة | حُفظت الصفحة | passive start / filler «بنجاح» |
| تم حذف الصفحة | حُذفت الصفحة | passive start / filler «بنجاح» |
| تم حفظ بيانات السياسات. | حُفظت بيانات السياسات. | passive start / filler «بنجاح» |
| تم حفظ الجهاز، وتعذر إكمال | حُفظ الجهاز، وتعذر إكمال | passive start / filler «بنجاح» |
| تم حفظ المسودة | حُفظت المسودة | passive start / filler «بنجاح» |
| تم نشر الجهاز | نُشر الجهاز | passive start / filler «بنجاح» |
| تم حفظ الجهاز | حُفظ الجهاز | passive start / filler «بنجاح» |
| تم إلغاء ربط حساب Google بنجاح | أُلغي ربط حساب Google | passive start / filler «بنجاح» |
| تم تغيير وضع الحركة إلى: | تغيّر وضع الحركة إلى: | passive start / filler «بنجاح» |
| تم حذف الجهاز من السلة | حُذف الجهاز من السلة | passive start / filler «بنجاح» |
| تم تحديث بعض الأسعار وفقًا لأحدث البيانات المتوفرة. | حُدّثت بعض الأسعار وفق أحدث البيانات. | passive start / filler «بنجاح» |
| تم تعليم كل الإشعارات كمقروءة | عُلّمت كل الإشعارات كمقروءة | passive start / filler «بنجاح» |
| تم حذف الإشعار | حُذف الإشعار | passive start / filler «بنجاح» |
| تم إلغاء الطلب | أُلغي الطلب | passive start / filler «بنجاح» |
| تم تأكيد استلام الدفع | تأكد استلام الدفع | passive start / filler «بنجاح» |
| تم استلام إشعار التحويل بنجاح، ويقوم فريق المتجر بمطابقة العملية وتأكيد الطلب. | وصل إشعار التحويل. يطابق المحل العملية ثم يؤكد الطلب. | passive start / filler «بنجاح» |
| تم رفض الإشعار السابق | رُفض الإشعار السابق | passive start / filler «بنجاح» |
| تم استلام المبلغ وتأكيد الطلب. | استُلم المبلغ وتأكد الطلب. | passive start / filler «بنجاح» |
| تم استلام الإشعار. بانتظار مراجعة المحل. | وصل الإشعار. بانتظار مراجعة المحل. | passive start / filler «بنجاح» |
| تم رفض إشعار التحويل. | رُفض إشعار التحويل. | passive start / filler «بنجاح» |
| تم تأكيد استلام المبلغ وجارٍ تجهيز الطلب. | استُلم المبلغ، وجارٍ تجهيز الطلب. | passive start / filler «بنجاح» |
| تم الاستلام | استُلم | passive start / filler «بنجاح» |
| خرج للتوصيل | قيد التوصيل | status name follows the API label |
| أرسلنا رمزًا ... | وصل رمز ... | no first-person plural |
| تم (step label) | مكتمل | one word, no passive |
| تم (copy button label) | نُسخ | result |

Tests updated for the new strings: `image-manager.test.jsx`, `order-number-date.test.jsx`, `payment-states.test.jsx`, `request-reference.test.jsx`, `auth-pages.test.jsx`, `orders.test.js`, `copy-voice-lint.test.js` (new cases: no baseline file, API 0 fail, passive and «أرسلنا» fixtures), `e2e/tests/09-admin-product-wizard.spec.js`; app: `test/features/orders_test.dart`.
