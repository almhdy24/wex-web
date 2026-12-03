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

- **Passive «تم/يتم» at string start**: 240 legacy strings across web and app (toasts such as «تم حفظ ...») are baselined in `tools/copy_passive_baseline.txt` (one line per string, with needle). The lint fails on any NEW one. Rewrite them and delete their baseline lines.
- **wex-api** was not touched (another agent owns it). Run against the default roots the shared lint reports 83 FAILs in the API (`يرجى` in services and emails, `تم ...` messages, plural voice in order emails and the closed-shop message). The web copy of the closed-shop message is already fixed.
- The price note literals in `src/content/ar.js`, `CartPage.jsx` and app `Ar.priceMayChange` now match `product.priceNote.short`.
- API reason text «متوقف: فعّل البنر ليظهر» (promotions visibility reason) still says «البنر»; it lives in the API.
- About 4,100 lines with Arabic remain in `src/content`, `src/pages`, `src/components` and app `lib`: they pass the lint; they were NOT moved into `strings.ar.json` (not cheap or safe in one pass; the app `Ar` class holds many constants).
- Legal policy pages are DB content and were not changed.
