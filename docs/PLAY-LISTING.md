# Google Play listing (draft, Phase 5)

Every sentence below is backed by code (see `docs/DATA-MAP.md`; policy text lives in the database and is edited in the admin) or is a placeholder. Nothing here promises a warranty, a delivery time, a return window or a price. Lengths (counted as characters): Arabic short description 60, English short description 71 (limit 80); Arabic full description 1441, English 1889 (limit 4000). Re-count after any edit.

## Store entry

| Field | Value |
|---|---|
| App name (Arabic, default) | ويكس تكنولوجي |
| App name (English) | Wex Technology |
| Package name | `com.wextechnology.wex_app` (from `android/app/build.gradle.kts`; owner confirms it matches the Play Console app) |
| Category | Shopping |
| Tags | Shopping (Play shows the category and up to 5 tags; choose in the console) |
| Contact email | TODO-OWNER support email (docs/OWNER-INPUT.md, `contact_email`) |
| Website | TODO-OWNER production domain; code default `https://wex-technology.com` |
| Phone | TODO-OWNER (optional) |
| Privacy policy URL | `https://wex-technology.com/privacy` (TODO-OWNER confirm domain; the page must be live and public, no login) |
| Account deletion URL | `https://wex-technology.com/delete-account` |
| Default language | Arabic (ar). Add English (en-US) as a second listing language |
| Target audience | 18 and over |

## Short description (maximum 80 characters)

Arabic (default):

```
تصفّح الأجهزة وثبّت السعر وحوّل بنكيًا وتابع طلبك من التطبيق
```

English:

```
Browse devices, lock the price, pay by bank transfer, track your order.
```

## Full description (maximum 4000 characters)

Arabic (default):

```
ويكس تكنولوجي متجر لبيع الأجهزة. يتيح لك التطبيق تصفّح المنتجات وإتمام الطلب ومتابعته من هاتفك.

ماذا يمكنك أن تفعل
- تصفّح الأجهزة بحسب الفئة، وابحث وصفّ النتائج بالمواصفات.
- شاهد صور كل جهاز ومواصفاته وحالته، مثل جديد أو مستعمل مستورد.
- قارن بين جهازين أو ثلاثة أجهزة في جدول واحد.
- احفظ ما يعجبك في المفضلة.
- أضف المنتجات إلى السلة وأكمل الطلب في ثلاث خطوات.
- استخدم كوبون الخصم إن كان لديك واحد، ويظهر الخصم قبل تأكيد الطلب.

كيف يعمل الطلب
- بعد تأكيد الطلب يُثبَّت السعر لمدة يحددها المتجر، فتحوّل المبلغ دون أن يتغير السعر.
- الدفع بالتحويل البنكي إلى حساب المتجر. تظهر حسابات التحويل في صفحة الطلب، ثم ترفع صورة إشعار التحويل من التطبيق.
- يراجع فريق المتجر إشعار التحويل وتتغير حالة الطلب، وتتابعها من طلباتي.
- اختر الاستلام من المحل أو التوصيل. تظهر مناطق التوصيل ورسوم كل منطقة قبل تأكيد الطلب.
- لا يعالج التطبيق مدفوعات بالبطاقات.

قبل أن تشتري
- عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ فورًا، ولا إرجاع بعد الاستلام.

الإشعارات
- يرسل التطبيق إشعارات حالة الطلب إن سمحت بذلك، وتتحكم في أنواعها من تفضيلات الإشعارات.

حسابك وخصوصيتك
- سجّل الدخول برمز يصل إلى بريدك الإلكتروني أو بحساب Google.
- لا يستخدم التطبيق أدوات تحليل أو إعلانات من أطراف خارجية.
- يمكنك حذف حسابك من صفحة حذف الحساب على موقعنا، وسياسة الخصوصية تشرح ما يُحذف وما يبقى دون هوية.

التواصل
- العنوان وساعات العمل ووسائل التواصل تظهر في التطبيق وفق إعدادات المتجر.
- سياسة الخصوصية: {PRIVACY_URL}
- حذف الحساب: {DELETE_URL}
```

English:

```
Wex Technology is a store for devices. The app lets you browse products, place an order and follow it from your phone.

What you can do
- Browse devices by category, search, and filter the results by specifications.
- See each device's photos, specifications and condition, such as new or imported used.
- Compare two or three devices in one table.
- Save what you like to your wishlist.
- Add products to the cart and complete the order in three steps.
- Use a discount coupon if you have one; the discount is shown before you confirm the order.

How ordering works
- After you confirm the order, the price is locked for a period set by the shop, so you can transfer the amount without the price changing.
- Payment is a bank transfer to the shop's account. The transfer accounts appear on the order page, then you upload the transfer receipt from the app.
- The shop team reviews the receipt and the order status changes. You follow it in My Orders.
- Choose pickup from the shop or delivery. Delivery areas and each area's fee are shown before you confirm the order.
- The app does not process card payments.

Before you buy
- Inspect the device when you receive it. If it has a clear technical defect, the amount is refunded to you immediately; there are no returns after receipt.

Notifications
- The app sends order status notifications if you allow them, and you control the types in notification preferences.

Your account and privacy
- Sign in with a code sent to your email, or with Google.
- The app uses no third-party analytics or advertising tools.
- You can delete your account from the Delete account page on our website, and the privacy policy explains what is deleted and what stays without identity.

Contact
- The address, working hours and contact options appear in the app according to the shop settings.
- Privacy policy: {PRIVACY_URL}
- Delete account: {DELETE_URL}
```

Replace `{PRIVACY_URL}` and `{DELETE_URL}` with the confirmed domain URLs before pasting. Claims to re-check against the release build before submitting: compare up to 3 products, wishlist, coupon field, three-step checkout and the notification preferences screen exist in the app build being released (they exist on the web; the app features are in Phase 4B).

## Release notes (Arabic, per release)

See `docs/RELEASE-CHECKLIST.md`, section Version and changelog.

## Graphic assets

| Asset | Spec | Source | Status |
|---|---|---|---|
| App icon | 512 x 512 PNG, 32-bit, up to 1 MB | `wex-app/assets/brand/play-store-512.png` (generated by `scripts/gen_brand_assets.py` in wex-app; do not redraw) | exists; check it still matches `assets/icon/app_icon.png` before upload |
| Feature graphic | 1024 x 500 PNG or JPEG, no transparency | `python3 scripts/make_feature_graphic.py` writes `docs/play/feature-graphic-1024x500.png` from the brand hero gradient and the white lockup | script only; run it on a PC or in CI. No tagline is documented in the brand files, so pass `--tagline` only with owner-approved text |
| Phone screenshots | 1080 x 1920 PNG, 8 images (Play allows 2 to 8) | see plan below | pending (Phase 5.1 build) |

Check the current size, format and count limits on the Play Console "Store listing" page when uploading; they are not asserted here beyond the values above.

## Screenshot plan (8 screens, 1080 x 1920, Arabic, light theme)

Capture from the release build on an emulator or from the CI golden/integration run, never from a phone with a real customer account. Use demo catalog data and the reviewer account; hide any real phone number, address or bank account (use the shop's settings in a demo environment, not real values). Same device frame and status bar on all eight.

| # | Screen | What it shows | Notes |
|---|---|---|---|
| 1 | Home | Hero, featured products, categories | Lead image; no price promises in banners |
| 2 | Store (catalog) | Grid with filter chips and search | Show an active filter |
| 3 | Product | Gallery, price, condition, key specifications | Show a product with condition "جديد" or "مستعمل مستورد" |
| 4 | Cart | Lines, quantity steppers, coupon field, total | Use a demo coupon |
| 5 | Order tracking | Order detail with the status timeline and transfer instructions | Mask account numbers |
| 6 | Notifications | List of order notifications | Demo order numbers |
| 7 | Wishlist and Compare | Wishlist grid, or the compare table with two devices | Pick the compare table if only one fits |
| 8 | Account | Profile, notification preferences, links to privacy and delete account | No real name or email |

Do not add overlay text claims (fast, original, guaranteed). If captions are used, reuse sentences from this file.
