# ROUND C.2 admin PWA: findings (area 6)

Scan: `غير محدد`, `undefined`, `null`, `NaN`, `Invalid Date`, `[object` in src/pages/admin, src/components/admin, src/content, src/features. Statics only (no browser).

## Fixed (guarded by src/__tests__/admin-no-unknown-fallback.test.js)
| Where | Was | Now |
| --- | --- | --- |
| components/admin/StatusChip.jsx | 'غير محدد' + help icon for an unknown status | raw value, neutral chip, one console.warn (shared map src/features/orders/eventTypes.js) |
| pages/admin/AdminPaymentsPage.jsx | sender 'غير محدد' | '—' |
| pages/admin/AdminDashboardPage.jsx | rate / lock hours 'غير محدد' | '—'; low-stock product type shown in Arabic (was raw `laptop`) |
| pages/admin/AdminProductsPage.jsx | brand 'ماركة غير محددة' | '—'; bulk messages use plural() ('جهاز واحد', 'جهازان', '3 أجهزة') |
| pages/admin/productForm/PreviewCard.jsx | 'السعر غير محدد' | 'لم يُدخل السعر بعد' |
| utils/formatters.js | stock / order status fallback 'غير محدد' / 'غير معروف' | raw value or '—' |
| components/admin/AdminPushSection.jsx | log status fallback 'غير معروف' | raw value or '—' |
| order detail, payments, bell | relative-only time | relative + absolute (YYYY-MM-DD HH:mm, 24 h, Khartoum, Western digits) |

No hit rendered 'undefined', 'null', 'Invalid Date' or '[object ...']. The NaN hits are `Number.isNaN` guards, not output.
Money: no `text-overflow: ellipsis` on any price selector in admin CSS; no 'ج.س' before a number in admin sources (all go through formatSdg / Intl en-US). Western digits: all admin number and date formatting uses en-US or `ar-EG-u-nu-latn`.

## Not fixed (needs a decision or a browser)
1. List screens with no empty state in code: AdminFaqPage, AdminHeroSlidesPage, AdminHomeSectionsPage, AdminPagesPage (they `.map()` the array; an empty list renders a blank area). AdminMediaPage has no loading state of its own (the picker does).
2. Sticky bars of AdminSettingsPage, AdminRatesPage, AdminHeroSlidesPage are copies of the old `.stickyBottomBar` (top-level screens, tab bar stays). They use `--admin-bottom-clearance` for content padding, not the new `--admin-content-bottom`; verify in CI screenshots that the last card is not covered.
3. AdminPromotionsPage prints `p.status` as the API sends it (Arabic words today); if the API ever returns an English enum it would show raw.
4. Identical button labels in one view: AdminOrderDetailPage history shows one 'مراجعة' per proof row (same label repeated by design; each has an aria-label with the reference number). Not changed.
5. Admin product price dialog shows the reference currency (د.إ). Allowed in admin only; not in any customer view.
6. Other detail screens (product form, promotion form) now hide the bottom tab bar; their own sticky bars use the shared vars (product form SaveBar updated; promotion form has no fixed bar). Needs a visual check on a phone with a notch.
7. The proof (transfer notice) has no sender bank in the API. The approve sheet shows sender name, reference number and the receiving bank from order.bank_details.
8. The API has no 'preparing' order status (confirmed IS the preparing stage; its timeline event type is `preparing`, 'قيد التجهيز'). The primary action at `confirmed` stays the next real transition ('جاهز للاستلام' / 'تسليم للمندوب'); 'تجهيز الطلب' needs an API status first.
