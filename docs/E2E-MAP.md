# E2E selector map

Every selector in the rewritten specs and the source element it targets. Lines are in the tree at commit time.

| Spec | Selector | Source |
|---|---|---|
| helpers addFirstProductToCart | `getByTestId('pdp-cta')` | src/pages/store/ProductDetailPage.jsx:413 |
| helpers addFirstProductToCart | status toast `أُضيف إلى السلة` | src/pages/store/ProductDetailPage.jsx:233, src/components/common/Toast.jsx:117, src/strings.g.js:33 |
| helpers addFirstProductToCart | `a[href^="/products/"]` | src/utils/productUrl.js:11, :20 |
| 02 | button `متابعة` on the cart | src/pages/store/CartPage.jsx:306 |
| helpers checkoutSubmit | `button[form="checkout-step-form"]` | src/pages/store/CheckoutPage.jsx:434 (form id), :650 (button), :658 (label) |
| helpers openCheckoutStep1 | heading 2 `التواصل` | src/pages/store/CheckoutPage.jsx:437 |
| helpers openCheckoutStep1 | account email text | src/pages/store/CheckoutPage.jsx:439 |
| helpers continueToStep2, 05 BUG 4 | `getByLabel('رقم الهاتف')` | src/pages/store/CheckoutPage.jsx:444 (label), :446 (input) |
| 02 invalid phone | alert `رقم الهاتف غير صحيح` | src/utils/checkoutValidation.js:15, src/pages/store/CheckoutPage.jsx:462 |
| helpers continueToStep2 | heading 2 `طريقة الاستلام` | src/pages/store/CheckoutPage.jsx:488 |
| 02, 05 BUG 5 | radios `الاستلام من المحل` and `التوصيل` | src/pages/store/CheckoutPage.jsx:491-497 |
| 05 BUG 5 | card icon plus check icon count (svg inside the wrapping label) | src/pages/store/CheckoutPage.jsx:506-507 |
| 05 BUG 5 | card text `حسب المنطقة`, then price from the chosen zone | src/pages/store/CheckoutPage.jsx:492, src/utils/safeFormatters.js:52-60 |
| 02, 05 BUG 5 | `getByLabel('المنطقة')` select, option index 1 | src/pages/store/CheckoutPage.jsx:532, :550 |
| 02 | `getByLabel('العنوان بالتفصيل')` | src/pages/store/CheckoutPage.jsx:559 |
| 02 pickup | text `العنوان:` | src/pages/store/CheckoutPage.jsx:520 |
| 02 | heading 2 `الدفع بالتحويل البنكي` | src/pages/store/CheckoutPage.jsx:582 |
| 02 | review rows `التوصيل: ` and `dd` with `الاستلام من المحل` | src/pages/store/CheckoutPage.jsx:590 |
| 02 | redirect to `/orders/WEX-...` | src/pages/store/CheckoutPage.jsx:383 |
| 02 | heading 1 with the order number | src/pages/store/OrderDetailPage.jsx:554 |
| 02 | countdown `HH:MM:SS` text | src/pages/store/OrderDetailPage.jsx:209, src/utils/orderState.js:268 |
| 02 | heading 2 `إشعار التحويل` | src/pages/store/OrderDetailPage.jsx:777 |
| 02 | `input[type="file"]:not([capture])` (gallery input) | src/pages/store/OrderDetailPage.jsx:804 (camera input :796 has capture) |
| 02 | image `صورة إشعار التحويل` | src/pages/store/OrderDetailPage.jsx:836 |
| 02 | button `إرسال الإشعار` | src/pages/store/OrderDetailPage.jsx:844 |
| 02 | heading 2 `إشعار التحويل قيد المراجعة` | src/pages/store/OrderDetailPage.jsx:592 |
| 03 | heading 1 `/WEX-.../` (screen header, print card h1 is a different element) | src/pages/admin/AdminOrderDetailPage.jsx:416 (screen), :361 (print) |
| 03 | heading 2 `بيانات العميل والتواصل` | src/pages/admin/AdminOrderDetailPage.jsx:448 |
| 08 | h1 `لوحة المؤشرات والعمليات` | src/pages/admin/AdminDashboardPage.jsx:218, src/content/admin.ar.js:51 |
| 08 | h1 `إدارة المنتجات والأجهزة` | src/pages/admin/AdminProductsPage.jsx:871, src/content/admin.ar.js:158 |
| 08 | h1 `إضافة جهاز جديد` | src/pages/admin/AdminProductFormPage.jsx:227 |
| 08 | h1 `إدارة طلبات الشراء` | src/pages/admin/AdminOrdersPage.jsx:288, src/content/admin.ar.js:120 |
| 08 | h1 `إعدادات المتجر والعمليات` | src/pages/admin/AdminSettingsPage.jsx:238, src/content/admin.ar.js:231 |
| 08 | h1 `إدارة حسابات الدفع البنكي` | src/pages/admin/AdminPaymentAccountsPage.jsx:236, src/content/admin.ar.js:304 |
| 08 | h1 `مناطق ورسوم التوصيل` | src/pages/admin/AdminShippingZonesPage.jsx:211 |
| 08 | nav `أقسام النموذج`, link `المواصفات` | src/components/admin/SectionNav.jsx:12, src/pages/admin/productForm/payload.js:26 |
| 08, 09 | heading 2 `المواصفات` | src/pages/admin/productForm/FormSection.jsx:9 |
| 09 | radiogroup `الفئة`, radio `حواسيب` | src/pages/admin/productForm/TypeSection.jsx:37, src/pages/admin/productForm/typeIcons.js:4 |
| 09 | `/admin/products/new?type=laptop` preselects the category | src/pages/admin/AdminProductFormPage.jsx:46 |
| 09 | `#f-name`, `#f-spec_data-model`, `#f-price_aed` | src/pages/admin/productForm/BasicsSection.jsx:54, :48, :59 |
| 09 | radiogroups `حجم الرام`, `سعة التخزين`, `حجم الشاشة`, `بطاقة الرسوميات` | src/components/admin/SegmentedControl.jsx:13, src/pages/admin/productForm/SpecFieldRenderer.jsx:88 |
| 09 | combobox `المعالج`, option `Core i5` | src/components/admin/Combobox.jsx:79, :103, src/pages/admin/productForm/SpecFieldRenderer.jsx:86 |
| 09 | group `نوع التخزين`, button `SSD (SATA)` with aria-pressed | src/components/admin/ChipMultiSelect.jsx:14-24 |
| 09 | button `نشر` | src/pages/admin/AdminProductFormPage.jsx:219, src/pages/admin/productForm/SaveBar.jsx:45 |
| 09 | region `إجراءات الحفظ` and its alert `راجع الحقول المحددة بالأحمر` | src/pages/admin/productForm/SaveBar.jsx:23, :25, src/pages/admin/productForm/useProductSave.js:47 |
| 09 | alerts `اسم الجهاز مطلوب`, `أدخل السعر`, `هذا الحقل مطلوب` | src/pages/admin/productForm/payload.js:123, :132, src/pages/admin/productForm/specModel.js:137 |
| 09 | toast `تم نشر الجهاز` | src/pages/admin/productForm/useProductSave.js:64 |
| 09 | `/admin/products?q=` filters the list | src/pages/admin/AdminProductsPage.jsx:117, :160 |
| 09 | button `حذف الجهاز` | src/pages/admin/AdminProductsPage.jsx:649 |
| 09 | alertdialog button `أرشفة` | src/pages/admin/AdminProductsPage.jsx:1120, src/components/admin/ConfirmDialog.jsx:85 |
| crawler, audit | timeouts raised; routes from `ADMIN_ROUTES` | src/app/adminRoutes.js |
