import { PAGE_BODY_MAX, PAGE_TITLE_MAX, PROTECTED_SLUGS, STORE_PAGE_SLUGS } from '../../../utils/storePage';

/** Arabic names of the standard pages, used for pages that have not been created yet. */
export const STANDARD_PAGE_NAMES = {
  privacy: 'سياسة الخصوصية',
  terms: 'شروط الاستخدام',
  returns: 'المرتجعات',
  delivery: 'الاستلام والتوصيل',
  contact: 'اتصل بالمحل',
  faq: 'الأسئلة الشائعة',
  'delete-account': 'حذف الحساب',
  about: 'عن المحل',
};

export const LEGAL_BANNER = 'هذه الصفحات مسؤوليتك القانونية. صفحات الخصوصية والشروط وحذف الحساب مطلوبة في Google Play ويجب أن تبقى فعّالة وكاملة.';

/** Tokens the API accepts in a page text, each with what it prints. */
export const PAGE_TOKENS = [
  { key: 'legal_entity', group: 'owner', label: 'الجهة المسؤولة عن المتجر' },
  { key: 'contact_email', group: 'owner', label: 'بريد التواصل' },
  { key: 'effective_date', group: 'owner', label: 'تاريخ سريان السياسات' },
  { key: 'grace_days', group: 'owner', label: 'مهلة حذف الحساب بالأيام' },
  { key: 'retention_days', group: 'owner', label: 'مدة الاحتفاظ ببيانات الطلبات بالأيام' },
  { key: 'hosting_country', group: 'owner', label: 'بلد استضافة البيانات' },
  { key: 'return_window', group: 'owner', label: 'نص سياسة الإرجاع بعد الاستلام' },
  { key: 'refund_method', group: 'owner', label: 'طريقة رد المبلغ' },
  { key: 'delivery_time', group: 'owner', label: 'مدة التوصيل' },
  { key: 'failed_delivery', group: 'owner', label: 'ما يحدث عند تعذر التوصيل' },
  { key: 'governing_law', group: 'owner', label: 'القانون الواجب التطبيق' },
  { key: 'liability', group: 'owner', label: 'حدود المسؤولية' },
  { key: 'suspension_terms', group: 'owner', label: 'شروط إيقاف الحساب' },
  { key: 'shop_address', group: 'shop', label: 'عنوان المحل من إعدادات المتجر' },
  { key: 'shop_phone', group: 'shop', label: 'هاتف المحل من إعدادات المتجر' },
  { key: 'shop_whatsapp', group: 'shop', label: 'واتساب المحل من إعدادات المتجر' },
  { key: 'working_hours', group: 'shop', label: 'ساعات العمل من إعدادات المتجر' },
  { key: 'brand', group: 'shop', label: 'اسم المتجر' },
  { key: 'lock_duration', group: 'shop', label: 'مدة تثبيت السعر بالصياغة العربية' },
  { key: 'lock_hours', group: 'shop', label: 'عدد ساعات تثبيت السعر' },
  { key: 'delete_account_form', group: 'block', label: 'نموذج حذف الحساب. اكتبه في سطر مستقل' },
];

export const TOKEN_GROUPS = [
  { id: 'owner', label: 'بيانات السياسات' },
  { id: 'shop', label: 'بيانات المتجر' },
  { id: 'block', label: 'نموذج جاهز' },
];

export const PROTECTED_HINT = 'صفحة مطلوبة في Google Play ولا يمكن تعطيلها.';
export const FORMAT_NOTE = 'روابط https وعناوين البريد تتحول إلى روابط. لا يُدعم HTML.';

export const FORMAT_HELP = [
  { code: '##', text: 'عنوان قسم. تُبنى منه قائمة المحتويات.' },
  { code: '###', text: 'عنوان فرعي. في الأسئلة الشائعة يكون كل سؤال بهذه الصيغة.' },
  { code: '-', text: 'بند في قائمة. اكتب كل بند في سطر يبدأ بشرطة ومسافة.' },
  { code: '', text: 'سطر فارغ يبدأ فقرة جديدة، والسطر الجديد داخل الفقرة يبقى سطرًا جديدًا.' },
];

export const isProtectedSlug = (slug) => PROTECTED_SLUGS.includes(slug);

/** Text with `token` written at the selection; returns the new text and the caret position after it. */
export function insertAtCursor(value, start, end, insert) {
  const text = String(value ?? '');
  const s = Number.isInteger(start) ? Math.max(0, Math.min(start, text.length)) : text.length;
  const e = Number.isInteger(end) ? Math.max(s, Math.min(end, text.length)) : s;
  return { value: text.slice(0, s) + insert + text.slice(e), caret: s + insert.length };
}

export const emptyForm = (slug = '') => ({
  slug, title: '', body: '', title_en: '', body_en: '', effective_date: '', is_active: true,
});

/** Form state of an API page (null values become empty strings). */
export function formFromPage(page) {
  if (!page) return emptyForm();
  return {
    slug: page.slug || '',
    title: page.title || '',
    body: page.body || '',
    title_en: page.title_en || '',
    body_en: page.body_en || '',
    effective_date: page.effective_date ? String(page.effective_date).slice(0, 10) : '',
    is_active: page.is_active === undefined ? true : [true, 1, '1', 'true'].includes(page.is_active),
  };
}

export function isDirty(form, original) {
  return Object.keys(form).some((k) => form[k] !== original[k]);
}

/** Request body: only changed fields on update, every field on create. Empty optional fields go as null. */
export function buildPayload(form, original, isNew) {
  const out = {};
  const keys = ['title', 'body', 'title_en', 'body_en', 'effective_date', 'is_active'];
  if (isNew) out.slug = form.slug.trim();
  keys.forEach((k) => {
    if (!isNew && form[k] === original[k]) return;
    const v = form[k];
    out[k] = ['title_en', 'body_en', 'effective_date'].includes(k) && v === '' ? null : v;
  });
  return out;
}

/**
 * Checks done before sending (the API repeats and extends them): { field: message }.
 * @param {ReturnType<typeof emptyForm>} form
 * @param {{isNew: boolean, protectedPage: boolean}} ctx
 */
export function validateForm(form, { isNew, protectedPage }) {
  const errors = {};
  if (isNew) {
    if (!form.slug.trim()) errors.slug = 'اكتب معرّف الرابط';
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) errors.slug = 'استخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات فقط';
    else if (form.slug.trim() === 'overrides') errors.slug = 'هذا المعرّف محجوز';
  }
  if (!form.title.trim()) errors.title = 'عنوان الصفحة مطلوب';
  else if (form.title.length > PAGE_TITLE_MAX) errors.title = 'العنوان أطول من الحد المسموح';
  if (protectedPage && !form.body.trim()) errors.body = 'هذه الصفحة مطلوبة ولا يمكن أن يكون نصها فارغًا';
  if (form.body.length > PAGE_BODY_MAX) errors.body = 'النص أطول من الحد المسموح';
  if (form.body_en.length > PAGE_BODY_MAX) errors.body_en = 'النص أطول من الحد المسموح';
  if (form.title_en.length > PAGE_TITLE_MAX) errors.title_en = 'العنوان أطول من الحد المسموح';
  if (form.effective_date && !/^\d{4}-\d{2}-\d{2}$/.test(form.effective_date)) errors.effective_date = 'أدخل تاريخًا صحيحًا';
  return errors;
}

/** Whether the save button may be pressed. */
export function canSave(form, original, { isNew, protectedPage }) {
  if (!isNew && !isDirty(form, original)) return false;
  if (!form.title.trim()) return false;
  if (protectedPage && !form.body.trim()) return false;
  return true;
}

const SHOP_DEMO = {
  shop_address: '[عنوان المحل]',
  shop_phone: '[هاتف المحل]',
  shop_whatsapp: '[واتساب المحل]',
  working_hours: '[ساعات العمل]',
  brand: '[اسم المتجر]',
  lock_duration: '[مدة التثبيت]',
  lock_hours: '[عدد الساعات]',
};

/** Sample token values for the live preview: the 13 owner values from /policies/values (empty shows a dash). */
export function previewValues(values, lang) {
  const out = { ...SHOP_DEMO };
  Object.entries(values || {}).forEach(([k, v]) => {
    const picked = v && typeof v === 'object' ? (v[lang] || v.ar || '') : v;
    out[k] = picked === '' || picked === null || picked === undefined ? '—' : String(picked);
  });
  return out;
}

/** Pages of the list: every API page plus a placeholder for each standard slug that does not exist yet. */
export function listWithMissing(pages) {
  const have = new Set(pages.map((p) => p.slug));
  const missing = STORE_PAGE_SLUGS.filter((s) => !have.has(s)).map((slug) => ({ slug, missing: true, title: STANDARD_PAGE_NAMES[slug] }));
  const order = (p) => { const i = STORE_PAGE_SLUGS.indexOf(p.slug); return i === -1 ? 99 : i; };
  return [...pages, ...missing].sort((a, b) => order(a) - order(b));
}
