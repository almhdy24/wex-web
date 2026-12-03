# Arabic copy glossary

One term per concept, the same on web, app and API. The shared lint (`tools/lint_copy_all.py`, `tools/lint_round_c.py`) enforces the stiff-phrase, plural-voice and typo rules; the term table below is the review reference (the machine-checked list lives in `docs/copy-glossary.json` and `docs/copy/banned_phrases.txt`).

## Terms

(See also `docs/GLOSSARY-AR.md`, the older general glossary.)

| Use | Meaning | Banned variants |
|---|---|---|
| الطلب | an order | الأوردر، الاوردر |
| السلة | the cart | العربة، الكارت |
| إشعار التحويل | proof of the bank transfer (the uploaded photo) | الإيصال، الريسيت، سند التحويل |
| المتجر | the app and the website as a whole | (not for the physical place) |
| المحل | the physical shop | (not for the app or website) |
| الجهاز | the laptop or device being sold | المنتج، السلعة |
| لابتوب | laptop | لاب توب، حاسوب محمول |
| الهاتف | the customer's phone | الجهاز (ambiguous with the laptop) |
| الإشعارات | notifications to the customer | التنبيهات (price alert is «نبّهني») |
| الإعلانات | banners and promotions in user-visible text | بنر، بانر، البنرات |
| مسؤول | admin user | مدير |
| الدعم | support | خدمة العملاء |
| الإنترنت | internet | النت |

## Voice rules

- Speak to one customer in the imperative: «أعد المحاولة»، «تحقق من اتصالك».
- No first-person plural: نحن، لدينا، عندنا، نعرض، نعاود، نحمّل، نعيد، نواصل، سنؤكد، سنقوم، ننصح، نوصي، نرسل، نؤكد، نساعد، لم نجد، أخبرنا، إلينا، علينا، لنا، فريقنا.
- No stiff phrases: يرجى، نقوم بـ، من فضلك قم بـ.
- No passive at the start of a string: يتم ...، تم ... Approved status names only: «تم التأكيد»، «تم التسليم». Existing legacy strings are baselined in `tools/copy_passive_baseline.txt`; new ones fail.
- Simple Fusha; one or two short sentences; neutral tone (no alarm words, no exclamation marks).
- Network messages state the cause and the next step.

## Allowed fixed phrases

- تواصل معنا
- اتصل بنا
- راسلنا على واتساب
- من نحن (page heading)

## Typos (lint fails)

| Wrong | Right |
|---|---|
| الان | الآن |
| لاكن | لكن |
| هاذا، هاذه | هذا، هذه |

## Punctuation

ASCII `...` for ellipsis (only «جارٍ ...»), `%` for percent, Western digits, no space before ، ؟ ؛ :, no tatweel, no emoji.
