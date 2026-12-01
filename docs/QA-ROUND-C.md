# QA Round C: 40 checks (APK, web, admin)

Use the signed APK built by CI from branch `fix/round-c` (wex-app), the web build from `fix/round-c`, and the admin at /admin.
Checks marked [API] need the Round C API deployed first (upgrade zip + migrations 2026-12-10-000001/2, then `prices:recompute`).
Tick each check. A failure goes to the owner with a screenshot.

## S1 to S12 (one check each, "how to see it is fixed")
1. **S1 toast** Open any product as a guest, then as a signed-in user. No red toast covers the gallery. Switch on airplane mode and tap the heart: ONE short sentence appears, no long reference number inside it.
2. **S1 details** In that toast tap "التفاصيل": a sheet shows the reference number, "نسخ الرقم", and (if a WhatsApp number is set) "أرسل عبر واتساب".
3. **S1 period** Set text size to maximum: no toast ends with a full stop alone on its own line.
4. **S1 guest** As a guest, open a product with the network inspector unavailable: no sign-in prompt, no error toast appears by itself (the page loads without any authenticated call). [API: user-state endpoint]
5. **S2 CTA label** Product page, phone width 320 to 360, text size maximum: the main button always shows its full label "أضف إلى السلة" (never "أضف إلى ال…").
6. **S2 dark CTA** Dark mode: the enabled button is light blue with dark text; a disabled button looks clearly different (grey surface, muted text). Both are readable.
7. **S2 price in bar** The sticky bar shows the price only after the main price scrolls out of view, and never squeezes the button.
8. **S3 gallery** The image fills a 4:3 frame (no navy bars around it); tap opens a full-screen viewer; pinch zooms.
9. **S3 action row** Under the price: ONE compact row of three equal buttons (تنبيه السعر، قارِن، مشاركة), not two full-width outlined buttons. The specs are visible sooner.
10. **S4 money** Home cards: every price shows all digits and "ج.س" (no "…" and no lost last digit). Try text size maximum.
11. **S5 rounded prices** [API] Prices are multiples of 5000 ج.س (for example 2,880,000 not 2,880,010). The cart total equals the sum shown on the order.
12. **S5 admin** [API] Admin product form shows "السعر النهائي للعميل" matching what the customer sees. Settings > price_rounding_step changes it.
13. **S6 recent rail** "ما شاهدته مؤخرًا" shows sharp 4:3 photos with a 2-line title and price, only after you have viewed at least one product, and is not clipped.
14. **S7 banners** Switch off the network: ONE slim offline banner sits directly above the bottom bar with text. No empty white panel with an X, and no clipped dark half-circle at the corner.
15. **S7 dismiss** Dismiss the update or offline banner with X: it stays dismissed after reopening the app (until its expiry).
16. **S8 icon** The tab "طلباتي", the empty orders screen, and the account list use a package icon, never a receipt with "$". Check the web tab bar and the admin too.
17. **S9 hero** With no active promotion there is no hero slot at all. With one, the card hugs its content (no large gap before the button) and the next slide only peeks as colour or image.
18. **S10 categories** The "الأقسام" section appears only when at least two categories have published products, and no card says "لا أجهزة" or "لا قطع".
19. **S11 trust strip** [API] The three points read: "السعر بالجنيه" / "الدفع بالتحويل" / "الاستلام والتوصيل" with true sublines; the digit is not detached from its noun ("4 ساعات"). Hidden if the API sends none.
20. **S12 language** Read home, product, cart, orders: no slogan, no hype ("أفضل الأسعار", "جودة عالية", "تسوق الآن"), no dialect, no exclamation marks, no emoji.

## Product and catalog
21. The page order is: gallery, brand and title, one-line specs, price and note, condition chips, action row, "حالة الجهاز", المرفقات, المواصفات, طريقة الطلب, الاستلام والتوصيل, sale note, related.
22. Condition labels read: جديد / حالة ممتازة / حالة جيدة جدًا / حالة جيدة (no A/B/C), with the explainer on tap.
23. The sale note appears, and no page claims warranty, testing or "original" unless the admin set it for that device.
24. Stock chip shows only for 1 or 2 left ("متبقٍّ جهاز واحد" / "متبقٍّ جهازان"). [API: stock_qty]
25. Counts read correctly: 1 = "جهاز واحد", 2 = "جهازان", 3 = "3 أجهزة", 12 = "12 جهازًا".
26. Search: "لاب", "هارد", "اتش بي", "ديل" find laptops, storage and HP/Dell products.
27. Search with no match shows "لا توجد نتائج مطابقة" and a WhatsApp button.

## Cart, orders, offline
28. The cart price lock text states the real duration from settings (not a fixed number).
29. A failed order submission shows one short sentence with "إعادة المحاولة"; retrying does not create a second order.
30. Kill the app while an order is pending: reopening shows the order or its correct status (no duplicate).
31. Receipt upload on a slow connection finishes (photo is reduced) or shows a retry, never a blank screen.
32. Offline: home and a previously opened product still open from cache with the offline banner.

## Admin
33. [API] Order waiting for payment: "تمديد التثبيت" +1/+2/+4 hours works, appears in the audit log, and the customer gets "تم تمديد مدة تثبيت السعر حتى ...".
34. [API] Entering a banned phrase in a promotion, trust point or notification shows the inline message "هذه العبارة غير مسموحة في النصوص التسويقية: ...".
35. [API] Trust points form: max 3, title 18, subline 30 characters; saving shows the strip in the app.
36. Admin copy: no "درهم" shown to customers anywhere; admin-only labels are fine.

## Release safety
37. The APK is the signed release build (installs over the previous one, not marked debuggable).
38. Sign out, then sign in again: wishlist and orders belong to the right account.
39. Delete-account flow still works end to end (code, grace period, cancel).
40. Dark mode and text size 200%: no clipped text on home, product, cart, orders, account.
