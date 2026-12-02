/**
 * The 13 owner policy values (settings `policy_values`, PATCH /admin/settings {policy_values}). Each is a string or
 * {ar, en}; grace_days and retention_days are the real deletion settings (the server keeps both in step).
 */
export const POLICY_VALUE_MAX = 1000;

/** @typedef {{key: string, label: string, help: string, kind: 'text'|'long'|'email'|'date'|'days', bilingual: boolean, min?: number, max?: number}} PolicyField */
/** @type {PolicyField[]} */
export const POLICY_FIELDS = [
  { key: 'legal_entity', label: 'الجهة المسؤولة', help: 'اسم الشركة أو صاحب المتجر كما يظهر في السياسات.', kind: 'text', bilingual: true },
  { key: 'contact_email', label: 'بريد التواصل', help: 'يصل إليه الزوار بطلبات الخصوصية وحذف الحساب. تأكد أنه يعمل.', kind: 'email', bilingual: false },
  { key: 'effective_date', label: 'تاريخ سريان السياسات', help: 'التاريخ الذي بدأ فيه العمل بالنصوص الحالية.', kind: 'date', bilingual: false },
  { key: 'grace_days', label: 'مهلة حذف الحساب بالأيام', help: 'المدة التي يستطيع فيها العميل التراجع عن طلب حذف حسابه.', kind: 'days', bilingual: false, min: 1, max: 90 },
  { key: 'retention_days', label: 'مدة الاحتفاظ ببيانات الطلبات بالأيام', help: 'بعدها تُخفَّض بيانات الطلبات المنتهية.', kind: 'days', bilingual: false, min: 30, max: 3650 },
  { key: 'hosting_country', label: 'بلد الاستضافة', help: 'البلد الذي تُحفظ فيه بيانات المتجر.', kind: 'text', bilingual: true },
  { key: 'return_window', label: 'سياسة الإرجاع', help: 'النص المعتمد: لا إرجاع بعد الاستلام. يرفض الخادم أي نص يخالف ذلك.', kind: 'long', bilingual: true },
  { key: 'refund_method', label: 'طريقة رد المبلغ', help: 'كيف يُرد المبلغ عند عيب تقني واضح.', kind: 'long', bilingual: true },
  { key: 'delivery_time', label: 'مدة التوصيل', help: 'اتركها فارغة حتى تؤكد المدة الفعلية.', kind: 'text', bilingual: true },
  { key: 'failed_delivery', label: 'ما يحدث عند تعذر التوصيل', help: 'اتركها فارغة حتى تؤكد الإجراء الفعلي.', kind: 'long', bilingual: true },
  { key: 'governing_law', label: 'القانون الواجب التطبيق', help: 'القانون الذي تخضع له الشروط.', kind: 'text', bilingual: true },
  { key: 'liability', label: 'حدود المسؤولية', help: 'ما يتحمله المتجر وما لا يتحمله.', kind: 'long', bilingual: true },
  { key: 'suspension_terms', label: 'شروط إيقاف الحساب', help: 'متى يُوقف الحساب وكيف يُبلَّغ صاحبه.', kind: 'long', bilingual: true },
];

/** The API value (string or {ar,en}) as the two form texts. */
export function splitValue(v) {
  if (v && typeof v === 'object') return { ar: String(v.ar ?? ''), en: String(v.en ?? '') };
  return { ar: v === null || v === undefined ? '' : String(v), en: '' };
}

/** @returns {Record<string, {ar: string, en: string}>} */
export function formFromValues(values) {
  return Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, splitValue(values?.[f.key])]));
}

const clean = (text) => text.trim();

/** String when there is no English text, {ar,en} otherwise. */
export function joinValue(field, parts) {
  if (!field.bilingual || !clean(parts.en)) return clean(parts.ar);
  return { ar: clean(parts.ar), en: clean(parts.en) };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Inline messages per `key` (ar text) and `key.en`; `only` limits the check to the changed keys. */
export function validatePolicyValues(form, only = null) {
  const errors = {};
  POLICY_FIELDS.filter((f) => !only || only.includes(f.key)).forEach((f) => {
    const { ar, en } = form[f.key];
    if (f.kind === 'days') {
      const n = Number(ar);
      if (!/^\d+$/.test(clean(ar)) || n < f.min || n > f.max) errors[f.key] = `أدخل عددًا بين ${f.min} و${f.max}`;
      return;
    }
    if (f.kind === 'date') {
      if (ar && !/^\d{4}-\d{2}-\d{2}$/.test(ar)) errors[f.key] = 'أدخل تاريخًا صحيحًا';
      return;
    }
    if (f.kind === 'email' && clean(ar) && !EMAIL_RE.test(clean(ar))) {
      errors[f.key] = 'أدخل بريدًا إلكترونيًا صحيحًا';
      return;
    }
    [['', ar], ['.en', en]].forEach(([suffix, text]) => {
      if (text.length > POLICY_VALUE_MAX) errors[`${f.key}${suffix}`] = `النص أطول من ${POLICY_VALUE_MAX} حرف`;
      else if (text.includes('{{')) errors[`${f.key}${suffix}`] = 'لا تكتب رموزًا بين أقواس مزدوجة هنا';
    });
  });
  return errors;
}

/** Only the changed keys, in the API shape. */
export function policyPayload(form, original) {
  const out = {};
  POLICY_FIELDS.forEach((f) => {
    const a = form[f.key];
    const b = original[f.key];
    if (a.ar === b.ar && a.en === b.en) return;
    out[f.key] = joinValue(f, a);
  });
  return out;
}

/**
 * The API names the key in front of its message ("legal_entity: ..."): returns { key, message } so the card can
 * show it under the right input.
 */
export function splitPolicyError(message) {
  const m = /^([a-z_]+):\s*(.+)$/s.exec(String(message || ''));
  if (m && POLICY_FIELDS.some((f) => f.key === m[1])) return { key: m[1], message: m[2] };
  return { key: null, message: String(message || '') };
}

/**
 * Settings after a change: when the deletion settings changed (RetentionCard) the matching policy values follow,
 * because the server keeps grace_days / retention_days equal to them.
 */
export function withSyncedDays(prev, patch) {
  const next = { ...prev, ...patch };
  const pv = { ...(next.policy_values || {}) };
  if (patch.account_deletion_grace_days !== undefined) pv.grace_days = String(patch.account_deletion_grace_days);
  if (patch.order_retention_days !== undefined) pv.retention_days = String(patch.order_retention_days);
  if (pv.grace_days !== undefined || pv.retention_days !== undefined) next.policy_values = pv;
  return next;
}
