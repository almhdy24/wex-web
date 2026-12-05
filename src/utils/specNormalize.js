// One shared rule for "is this typed or legacy value one of the options?" (mirrored in PHP: SpecValueMatcher).
// "32GB", "32 gb", "٣٢ غيغا" -> 32; "1TB" -> 1024; 15.6" -> 15.6; "10th gen", "الجيل 10", "G10" -> 10.

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

const western = (s) => String(s).replace(/[٠-٩۰-۹]/g, (d) => {
  const i = AR_DIGITS.indexOf(d);
  return String(i >= 0 ? i : FA_DIGITS.indexOf(d));
});

const TB = '(?:tb|tera|terabyte|تيرا|تيرابايت|t)';
const GB = '(?:gb|gig|gigabyte|g|غيغا|قيقا|جيجا|غيغابايت|جيجابايت|)';
const INCH = '(?:inch|in|بوصة|بوصه)';
const GEN = '(?:gen|generation|الجيل|جيل|g)';
const num = (x) => String(Number(x));

/** Canonical comparison key of a value or label. Numeric-ish values become `n:<number>`, the rest `t:<text>`. */
export function canonicalKey(raw) {
  let s = western(String(raw ?? '')).toLowerCase();
  s = s.replace(/٫/g, '.').replace(/،/g, '.').replace(/,/g, '.');
  s = s.replace(/[\s"'″”“’‘_\-–—]+/g, '');
  if (s === '') return '';
  let m = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)${TB}$`));
  if (m) return `n:${num(Number(m[1]) * 1024)}`;
  m = s.match(new RegExp(`^(\\d+(?:\\.\\d+)?)(?:${GB}|${INCH})$`));
  if (m) return `n:${num(m[1])}`;
  m = s.match(new RegExp(`^(?:${GEN})?(\\d+)(?:th|st|nd|rd)?(?:gen|generation|جيل)?$`));
  if (m) return `n:${num(m[1])}`;
  const t = s.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  return `t:${t}`;
}

/**
 * The option value a typed/legacy value stands for, or null. Exact value wins, then label, then canonical key.
 * Ambiguous canonical matches return null (never guess).
 */
export function matchOption(options = [], raw) {
  const r = String(raw ?? '').trim();
  if (r === '') return null;
  const list = options.map((o) => ({ value: String(o.value), label: String(o.label ?? '') }));
  const exact = list.find((o) => o.value === r) || list.find((o) => o.label === r);
  if (exact) return exact.value;
  const k = canonicalKey(r);
  if (k === '') return null;
  const hits = list.filter((o) => canonicalKey(o.value) === k || canonicalKey(o.label) === k);
  const values = [...new Set(hits.map((o) => o.value))];
  return values.length === 1 ? values[0] : null;
}
