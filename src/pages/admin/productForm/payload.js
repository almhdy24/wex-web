// Pure form <-> API mapping for the product form: empty state, API->form, form->payload,
// client validation and server error mapping (error.fields), with section routing for scroll/focus.
import { hasArabic } from './formLogic';
import { cleanSpecs, validateSpecs, isEmptyValue } from './specModel';

export const TYPE_SLUG = { laptop: 'laptops', phone: 'phones', accessory: 'accessories' };
export const CONDITIONS = [
  { value: 'new', label: 'جديد' },
  { value: 'used_imported', label: 'مستعمل مستورد' },
  { value: 'refurbished', label: 'مجدد' },
];
export const STATUSES = [
  { value: 'draft', label: 'مسودة', hint: 'لا تظهر للعملاء' },
  { value: 'published', label: 'منشور', hint: 'يظهر في المتجر' },
  { value: 'archived', label: 'مخفي', hint: 'محفوظ دون عرض' },
];
export const FALLBACK_GRADES = [
  { value: 'new', label: 'جديد', explain: 'جهاز جديد بالكرتونة ولم يُستخدم.' },
  { value: 'A', label: 'ممتاز (A)', explain: 'مستعمل بحالة شبه جديدة: بلا خدوش ظاهرة ويعمل بكفاءة كاملة.' },
  { value: 'B', label: 'جيد (B)', explain: 'مستعمل بحالة جيدة: خدوش خفيفة لا تؤثر على الأداء.' },
  { value: 'C', label: 'مقبول (C)', explain: 'مستعمل بآثار استخدام واضحة، يعمل بشكل سليم وبسعر أقل.' },
];

export const SECTION_IDS = ['type', 'basics', 'photos', 'specs', 'extras'];
export const SECTION_LABELS = {
  type: 'نوع المنتج', basics: 'المعلومات الأساسية', photos: 'الصور', specs: 'المواصفات', extras: 'إضافات',
};

export const EMPTY_FORM = {
  type: '', subcategory: '', brand_id: '', brand_text: '', name: '', condition: 'used_imported', condition_grade: '',
  price_aed: '', compare_at_price: '', stock_quantity: 1, sku: '', warranty_days: '', warranty_text: '',
  included_items: [], short_description: '', description: '', private_notes: '', serial_number: '',
  status: 'draft', is_featured: false, specs: {},
};

const asArray = (v) => {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === 'string' && v.trim().startsWith('[')) {
    try { const j = JSON.parse(v); return Array.isArray(j) ? j.map(String) : []; } catch { return []; }
  }
  return [];
};

export const statusFromFlags = (p) =>
  p.status || (p.is_draft ? 'draft' : p.is_active === false || p.is_active === 0 ? 'archived' : 'published');

/** API product -> form state. `duplicate` resets identity-bound fields (sku, serial, status). */
export function productToForm(p, { duplicate = false } = {}) {
  const specs = p.spec_data && typeof p.spec_data === 'object' && !Array.isArray(p.spec_data) ? { ...p.spec_data } : {};
  return {
    ...EMPTY_FORM,
    type: p.type || '',
    subcategory: p.subcategory || '',
    brand_id: p.brand_id ? String(p.brand_id) : '',
    brand_text: p.brand_name || '',
    name: duplicate ? `${p.name || ''} (نسخة)` : p.name || '',
    condition: p.condition || 'used_imported',
    condition_grade: p.condition_grade || '',
    price_aed: p.price_aed ? String(p.price_aed) : '',
    compare_at_price: p.compare_at_price ? String(p.compare_at_price) : '',
    stock_quantity: Number(p.stock_quantity ?? 1),
    sku: duplicate ? '' : p.sku || '',
    warranty_days: p.warranty_days != null ? String(p.warranty_days) : '',
    warranty_text: p.warranty_text || '',
    included_items: asArray(p.included_items),
    short_description: p.short_description || '',
    description: p.description || '',
    private_notes: p.private_notes || '',
    serial_number: duplicate ? '' : p.serial_number || '',
    status: duplicate ? 'draft' : statusFromFlags(p),
    is_featured: duplicate ? false : Boolean(p.is_featured),
    specs,
  };
}

const text = (v, editing) => {
  const t = String(v ?? '').trim();
  return t || (editing ? null : undefined);
};
const intOrNull = (v) => (v === '' || v == null ? null : Number(v));

/**
 * form -> POST/PATCH body. `status` overrides the form's visibility (save as draft / publish).
 * spec_data arrays stay arrays (multiselect) and `<key>_other` is only sent when "other" is chosen.
 */
export function buildProductPayload(form, { fields = [], categoryId = null, status, editing = false } = {}) {
  const accessory = form.type === 'accessory';
  const price = intOrNull(form.price_aed);
  const compare = intOrNull(form.compare_at_price);
  const warranty = intOrNull(form.warranty_days);
  const spec_data = cleanSpecs(fields, form.specs);
  return {
    name: form.name.trim(),
    type: form.type,
    category_id: categoryId ? Number(categoryId) : undefined,
    subcategory: accessory ? form.subcategory || undefined : undefined,
    brand_id: form.brand_id ? Number(form.brand_id) : editing ? null : undefined,
    condition: form.condition,
    condition_grade: form.condition_grade || (editing ? null : undefined),
    price_aed: price ?? undefined,
    compare_at_price: compare || (editing ? null : undefined),
    stock_quantity: Number(form.stock_quantity) || 0,
    sku: text(form.sku, editing),
    warranty_days: warranty ?? (editing ? null : undefined),
    warranty_text: text(form.warranty_text, editing),
    included_items: form.included_items.length ? form.included_items : editing ? [] : undefined,
    short_description: text(form.short_description, editing),
    description: text(form.description, editing),
    private_notes: text(form.private_notes, editing),
    serial_number: text(form.serial_number, editing),
    status: status || form.status,
    is_featured: form.is_featured ? 1 : 0,
    spec_data,
  };
}

const MAX_PRICE = 10000000;

/** Client validation with the API's field names (`spec_data.<key>` for specs). */
export function validateProduct(form, fields = [], { draft = false } = {}) {
  const e = {};
  const name = form.name.trim();
  if (!name) e.name = 'اسم الجهاز مطلوب';
  else if (name.length < 3) e.name = 'اسم الجهاز قصير جداً';
  else if (name.length > 191) e.name = 'اسم الجهاز طويل جداً';
  if (!form.type) e.type = 'اختر نوع المنتج';
  if (draft) return e;

  if (form.type === 'accessory' && !form.subcategory) e.subcategory = 'اختر نوع الملحق';
  if (!CONDITIONS.some((c) => c.value === form.condition)) e.condition = 'اختر حالة الجهاز';
  const price = Number(form.price_aed);
  if (form.price_aed === '' || !Number.isFinite(price) || price <= 0) e.price_aed = 'أدخل السعر';
  else if (!Number.isInteger(price)) e.price_aed = 'السعر رقم صحيح بدون كسور';
  else if (price > MAX_PRICE) e.price_aed = 'السعر كبير جداً';
  if (form.compare_at_price !== '' && Number(form.compare_at_price) !== 0) {
    const c = Number(form.compare_at_price);
    if (!Number.isInteger(c) || c <= 0) e.compare_at_price = 'السعر قبل الخصم رقم صحيح';
    else if (Number.isFinite(price) && c <= price) e.compare_at_price = 'السعر قبل الخصم أكبر من سعر البيع';
  }
  const stock = Number(form.stock_quantity);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) e.stock_quantity = 'الكمية رقم صحيح بين 0 و 100000';
  if (form.warranty_days !== '' && !(Number.isInteger(Number(form.warranty_days)) && Number(form.warranty_days) >= 0 && Number(form.warranty_days) <= 3650)) {
    e.warranty_days = 'المدة بالأيام بين 0 و 3650';
  }
  return { ...e, ...validateSpecs(fields, form.specs, { draft }) };
}

/**
 * What a publish still needs, as short Arabic names in on-screen order (photos are recommended, not required by the API).
 * Mirrors validateProduct (publish rules) so the Publish button can say what is missing instead of failing silently.
 */
export function missingForPublish(form, fields = []) {
  const errs = validateProduct(form, fields, { draft: false });
  const out = [];
  Object.keys(errs).forEach((k) => out.push({ key: k, label: fieldLabel(k, fields) || errs[k] }));
  const rank = (k) => SECTION_IDS.indexOf(sectionOfField(k));
  return out.sort((a, b) => rank(a.key) - rank(b.key));
}

export function sectionOfField(key, privateKeys = new Set()) {
  if (key.startsWith('spec_data.')) {
    const base = key.slice(10).replace(/_other$/, '');
    if (privateKeys.has(base) || base === 'included_items') return 'extras';
    return base === 'model' ? 'basics' : 'specs';
  }
  if (key === 'type' || key === 'subcategory' || key === 'category_id') return 'type';
  if (key === 'images' || key.startsWith('image')) return 'photos';
  if (['name', 'brand_id', 'condition', 'condition_grade', 'price_aed', 'compare_at_price', 'stock_quantity', 'sku'].includes(key)) return 'basics';
  if (key === 'spec_data') return 'specs';
  return 'extras';
}

/** First failing field in on-screen (section) order. */
export function firstErrorKey(errors, privateKeys) {
  const rank = (k) => SECTION_IDS.indexOf(sectionOfField(k, privateKeys));
  return Object.keys(errors).filter((k) => errors[k]).sort((a, b) => rank(a) - rank(b))[0] || null;
}

export function sectionsWithErrors(errors, privateKeys) {
  const set = new Set();
  Object.keys(errors).forEach((k) => errors[k] && set.add(sectionOfField(k, privateKeys)));
  return set;
}

/** error.fields ({field: string|string[]}) -> {field: arabic message}; non-Arabic text gets a safe fallback. */
const FIELD_LABELS = {
  name: 'اسم الجهاز', type: 'الفئة', subcategory: 'نوع الملحق', brand_id: 'الماركة', condition: 'الحالة', condition_grade: 'درجة الجودة',
  price_aed: 'السعر', compare_at_price: 'السعر قبل الخصم', stock_quantity: 'الكمية', sku: 'رمز المنتج', warranty_days: 'المدة بالأيام',
  description: 'ملاحظات للعميل', private_notes: 'ملاحظات خاصة', serial_number: 'الرقم التسلسلي', images: 'الصور', status: 'الظهور',
};
/** Label for a field key (base fields, then the schema's spec labels). */
export const fieldLabel = (key, specFields = []) => {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  const k = key.replace(/^spec_data\./, '').replace(/_other$/, '');
  return specFields.find((f) => f.key === k)?.label || null;
};

export function mapApiFieldErrors(fields, specFields = []) {
  const out = {};
  if (!fields || typeof fields !== 'object') return out;
  Object.entries(fields).forEach(([k, v]) => {
    const t = Array.isArray(v) ? v[0] : v;
    if (typeof t === 'string' && t) out[k] = hasArabic(t) ? t : `${fieldLabel(k, specFields) ? `${fieldLabel(k, specFields)}: ` : ''}عدّل القيمة ثم احفظ`;
  });
  return out;
}

/**
 * Classifies a save failure so the UI can show the REAL API message and the right affordance.
 * kind: schema_outdated | conflict | validation | server | other
 */
export function classifySaveError(err, describe, specFields = []) {
  const info = describe(err, 'تعذر حفظ الجهاز');
  const fieldErrs = mapApiFieldErrors(err?.fields ?? err?.errors, specFields);
  let kind = 'other';
  if (info.code === 'SCHEMA_OUTDATED') kind = 'schema_outdated';
  else if (info.status === 409 || info.code === 'CONFLICT') kind = 'conflict';
  else if (Object.keys(fieldErrs).length > 0 || info.status === 422 || info.code === 'VALIDATION_FAILED') kind = 'validation';
  else if (info.status >= 500 || info.code === 'SERVER_ERROR') kind = 'server';
  if (kind === 'conflict' && !Object.keys(fieldErrs).length && /sku|رمز المنتج/i.test(info.message)) {
    fieldErrs.sku = info.message;
  }
  return { kind, message: info.message, requestId: info.requestId, code: info.code, status: info.status, fieldErrors: fieldErrs };
}

export const hasContent = (form) =>
  Boolean(form.name.trim() || form.type || form.price_aed || !isEmptyValue(form.specs));
