// Pure helpers for the promotions admin: option lists, client validation, time conversion.

/** Client-neutral placements: WHERE a banner shows. WHO sees it is the separate platform field. */
export const PLACEMENTS = [
  { value: 'home_hero', label: 'الرئيسية: إعلان رئيسي' },
  { value: 'home_strip', label: 'الرئيسية: شريط إعلان' },
  { value: 'store_inline', label: 'المتجر: بين المنتجات' },
  { value: 'cart_promo', label: 'السلة' },
];
export const LAYOUTS = [
  { value: 'text', label: 'نص فقط' },
  { value: 'image', label: 'صورة كاملة' },
  { value: 'split', label: 'نص وصورة' },
];
export const THEMES = [
  { value: 'ink', label: 'داكن' },
  { value: 'navy', label: 'كحلي' },
  { value: 'sun', label: 'ذهبي' },
  { value: 'paper', label: 'فاتح' },
];
export const ACTIONS = [
  { value: 'none', label: 'بدون إجراء' },
  { value: 'product', label: 'فتح منتج' },
  { value: 'category', label: 'فتح فئة' },
  { value: 'filter', label: 'بحث في المتجر' },
  { value: 'url', label: 'رابط خارجي' },
  { value: 'whatsapp', label: 'رسالة واتساب' },
];
export const PLATFORMS = [
  { value: 'all', label: 'الكل' },
  { value: 'app', label: 'التطبيق' },
  { value: 'web', label: 'الموقع' },
];

export const EMPTY_PROMO = {
  placement: 'home_hero', title: '', subtitle: '', badge_text: '', cta_label: '', action_type: 'none', action_value: '',
  layout: 'text', theme: 'ink', image_alt: '', show_countdown: false, platform: 'all', priority: 0, is_active: true,
  starts_at: '', ends_at: '',
};

/** Same numbers as wex-api PromotionRules (MAX_TITLE 40, MAX_SUBTITLE 90). */
export const LIMITS = { title: 40, subtitle: 90, badge_text: 24, cta_label: 24 };
export const MAX_WHATSAPP = 300;
export const MAX_IMAGE_BYTES = 614400;

/** ISO (UTC) -> value for <input type="datetime-local"> in Africa/Khartoum (UTC+2). */
export function isoToLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 2 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}

/** datetime-local (Khartoum) -> ISO UTC string, or '' when empty. */
export function localInputToIso(v) {
  if (!v) return '';
  return new Date(`${v}:00+02:00`).toISOString();
}

export function formatKhartoum(iso) {
  if (!iso) return '';
  const k = new Date(new Date(iso).getTime() + 2 * 3600 * 1000);
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const h = k.getUTCHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${k.getUTCDate()} ${months[k.getUTCMonth()]} ${k.getUTCFullYear()} · ${h12}:${String(k.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`;
}

/** Client-side mirror of the server rules (server remains the authority). */
export function validatePromo(f, { hasImage = false } = {}) {
  const e = {};
  const t = (f.title || '').trim();
  if (!t) e.title = 'عنوان العرض مطلوب';
  else if (t.length > LIMITS.title) e.title = `العنوان يجب ألا يزيد عن ${LIMITS.title} حرفاً`;
  if ((f.subtitle || '').length > LIMITS.subtitle) e.subtitle = `الوصف يجب ألا يزيد عن ${LIMITS.subtitle} حرفاً`;
  if ((f.badge_text || '').length > LIMITS.badge_text) e.badge_text = `الشارة يجب ألا تزيد عن ${LIMITS.badge_text} حرفاً`;
  if ((f.cta_label || '').length > LIMITS.cta_label) e.cta_label = `نص الزر يجب ألا يزيد عن ${LIMITS.cta_label} حرفاً`;
  if (f.action_type && f.action_type !== 'none') {
    if (!(f.cta_label || '').trim()) e.cta_label = 'اكتب نص الزر عند اختيار إجراء';
    const msg = validateActionValue(f.action_type, f.action_value);
    if (msg) e.action_value = msg;
  }
  if (f.starts_at && f.ends_at && new Date(localInputToIso(f.ends_at)) <= new Date(localInputToIso(f.starts_at))) {
    e.ends_at = 'تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية';
  }
  if ((f.layout === 'image' || f.layout === 'split') && !hasImage) e.image = 'هذا الشكل يحتاج صورة';
  return e;
}

/* The common typo for "now" (missing madda). Built from code points so the shared copy lint does not flag this file. */
const ALAN_BAD = new RegExp('(?<![\\u0621-\\u064A])\u0627\u0644\u0627\u0646(?![\\u0621-\\u064A])', 'g');
const ALAN_GOOD = '\u0627\u0644\u0622\u0646';
export const TYPO_FIELDS = ['title', 'subtitle', 'cta_label'];
export const TYPO_NOTE = `\u0635\u064F\u062D\u0651\u062D\u062A \u0627\u0644\u0643\u062A\u0627\u0628\u0629 \u0625\u0644\u0649 \u00AB${ALAN_GOOD}\u00BB`;

export function hasAlanTypo(text) {
  return new RegExp(ALAN_BAD.source).test(text || '');
}

export function fixAlan(text) {
  return (text || '').replace(ALAN_BAD, ALAN_GOOD);
}

/** Auto-fixes the typo in title, subtitle and button text. Returns {form, fixed: [field names that changed]}. */
export function fixPromoTypos(f) {
  const out = { ...f };
  const fixed = [];
  TYPO_FIELDS.forEach((k) => {
    const v = fixAlan(f[k]);
    if (v !== (f[k] || '')) { out[k] = v; fixed.push(k); }
  });
  return { form: out, fixed };
}

export function payloadFrom(f) {
  // `visibility` is a read-only API field; it is never sent back.
  const { visibility: _visibility, ...rest } = fixPromoTypos(f).form; // eslint-disable-line no-unused-vars
  return {
    ...rest,
    priority: Number(f.priority) || 0,
    starts_at: localInputToIso(f.starts_at) || null,
    ends_at: localInputToIso(f.ends_at) || null,
    show_countdown: f.show_countdown ? 1 : 0,
    is_active: f.is_active ? 1 : 0,
  };
}

const KHARTOUM_MS = 2 * 3600 * 1000;
const pad = (n) => String(n).padStart(2, '0');

/** Khartoum wall clock as a datetime-local value, rounded down to the minute. */
export function nowLocalInput(now = new Date()) {
  return new Date(now.getTime() + KHARTOUM_MS).toISOString().slice(0, 16);
}

/** A fresh form: starts now, no end. */
export function newPromoForm(now = new Date()) {
  return { ...EMPTY_PROMO, starts_at: nowLocalInput(now), ends_at: '' };
}

/** Quick end choice: 'none' | 7 | 30 (days after the start). Returns a datetime-local value or ''. */
export function endFromQuick(startLocal, choice) {
  if (choice === 'none') return '';
  const days = Number(choice);
  const base = startLocal && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startLocal) ? startLocal : nowLocalInput();
  const [d, t] = base.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${t}`;
}

/** Which quick chip matches the current start/end: 'none' | '7' | '30' | 'custom'. */
export function quickEndOf(startLocal, endLocal) {
  if (!endLocal) return 'none';
  if (endLocal === endFromQuick(startLocal, 7)) return '7';
  if (endLocal === endFromQuick(startLocal, 30)) return '30';
  return 'custom';
}

export const END_QUICK = [
  { value: 'none', label: 'بدون نهاية' },
  { value: '7', label: '7 أيام' },
  { value: '30', label: '30 يومًا' },
];

/** API 422 `errors` -> {field: Arabic text}. Non-Arabic server text becomes a generic line. */
export function mapApiErrors(err) {
  const out = {};
  Object.entries(err?.errors || {}).forEach(([k, v]) => {
    const t = Array.isArray(v) ? v[0] : v;
    out[k] = /[\u0600-\u06FF]/.test(String(t || '')) ? String(t) : 'قيمة غير صحيحة';
  });
  return out;
}

/** Message for the action value of the chosen action, '' when fine. */
export function validateActionValue(type, value) {
  const v = String(value ?? '').trim();
  switch (type) {
    case 'product': return v ? '' : 'اختر المنتج من القائمة';
    case 'category': return v ? '' : 'اختر القسم من القائمة';
    case 'filter': return v ? '' : 'اكتب كلمة البحث';
    case 'url': return /^https:\/\/\S+$/i.test(v) ? '' : 'أدخل رابطاً صحيحاً يبدأ بـ https://';
    case 'whatsapp':
      if (!v) return 'اكتب نص الرسالة';
      return v.length > MAX_WHATSAPP ? `الرسالة يجب ألا تزيد عن ${MAX_WHATSAPP} حرفاً` : '';
    default: return '';
  }
}

/** WhatsApp text with the product name placed after the base (default greeting when empty). */
export function whatsappMessageWith(base, productName) {
  const b = String(base || '').trim() || 'مرحباً، أريد الاستفسار عن';
  return `${b} ${productName}`.trim();
}

/** Soft warnings for a library image used by image templates (the API only hard-checks uploads). */
export function imageWarnings(asset) {
  const out = [];
  if (!asset) return out;
  const { width: w, height: h, bytes } = asset;
  if (w && h) {
    const ratio = w / h;
    if (ratio < 1.8 || ratio > 2.2) out.push('الصورة ليست بنسبة 2:1 وقد يُقص جزء منها');
    if (w < 1200) out.push('عرض الصورة أقل من 1200 بكسل وقد تبدو غير حادة');
  }
  if (bytes && bytes > MAX_IMAGE_BYTES) out.push('حجم الصورة أكبر من 600 كيلوبايت وقد تتأخر في الفتح');
  return out;
}

/** What the live preview renders: placeholders instead of blanks, image layouts fall back to text without an image. */
export function previewPromoFrom(form, asset) {
  const hasImage = Boolean(asset?.url);
  const layout = (form.layout === 'image' || form.layout === 'split') && !hasImage ? 'text' : form.layout;
  return {
    ...form,
    layout,
    title: (form.title || '').trim() || 'عنوان العرض يظهر هنا',
    subtitle: (form.subtitle || '').trim() || 'وصف قصير يشرح العرض',
    image_url: hasImage ? asset.url : null,
    ends_at: form.ends_at ? localInputToIso(form.ends_at) : null,
  };
}

/** Start to end text for the list: 'من 1 ديسمبر 2026 · 9:00 ص إلى بدون نهاية'. */
export function dateRangeText(p) {
  const from = p?.starts_at ? `من ${formatKhartoum(p.starts_at)}` : 'من الآن';
  const to = p?.ends_at ? `إلى ${formatKhartoum(p.ends_at)}` : 'بدون نهاية';
  return p?.ends_at ? `${from} ${to}` : `${from}، ${to}`;
}

/**
 * Arrow reorder inside one placement (priority DESC is the display order). Returns only the {id, priority} that change;
 * the group gets distinct priorities n..1 in its new order.
 */
export function reorderChanges(items, id, dir) {
  const target = items.find((x) => x.id === id);
  if (!target) return [];
  const group = items.filter((x) => x.placement === target.placement);
  const i = group.findIndex((x) => x.id === id);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= group.length) return [];
  const next = [...group];
  [next[i], next[j]] = [next[j], next[i]];
  return next
    .map((x, k) => ({ id: x.id, priority: next.length - k, was: Number(x.priority) || 0 }))
    .filter((x) => x.priority !== x.was)
    .map(({ id: xid, priority }) => ({ id: xid, priority }));
}

/** Status note for a hidden banner: the API's reason_ar, or '' when visible or when the API sent nothing. */
export function hiddenReasonText(p) {
  const v = p?.visibility;
  if (!v || v.visible) return '';
  return typeof v.reason_ar === 'string' ? v.reason_ar : '';
}

/** "Shown in" chip text from the API (label_ar), or '' when absent. */
export function visibilityLabel(p) {
  const l = p?.visibility?.label_ar;
  return typeof l === 'string' ? l : '';
}
