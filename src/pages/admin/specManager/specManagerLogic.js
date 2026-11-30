// Pure helpers for the spec schema manager (raw admin rows from GET /admin/spec-fields).
export const FIELD_TYPES = [
  { value: 'text', label: 'نص قصير' },
  { value: 'textarea', label: 'نص طويل' },
  { value: 'number', label: 'رقم' },
  { value: 'select', label: 'اختيار واحد' },
  { value: 'multiselect', label: 'اختيار متعدد' },
  { value: 'boolean', label: 'نعم أو لا' },
  { value: 'range', label: 'نطاق' },
];
export const typeLabel = (t) => FIELD_TYPES.find((x) => x.value === t)?.label || t;
export const hasOptions = (t) => t === 'select' || t === 'multiselect';

export const FLAGS = [
  { key: 'required', label: 'مطلوب' },
  { key: 'filterable', label: 'قابل للتصفية' },
  { key: 'searchable', label: 'قابل للبحث' },
  { key: 'show_on_card', label: 'يظهر على البطاقة' },
  { key: 'allow_other', label: 'يسمح بخيار آخر' },
  { key: 'is_private', label: 'خاص بالإدارة' },
];
export const GROUPS = [
  ['basic', 'الأساسيات'], ['cpu', 'المعالج'], ['memory', 'الذاكرة والتخزين'], ['screen', 'الشاشة'],
  ['gpu', 'كرت الشاشة'], ['extra', 'تفاصيل إضافية'], ['private', 'للإدارة فقط'],
];

/** Fields of one scope: category-wide (typeId null) or one product type's own fields, in `sort` order. */
export const fieldsOfScope = (rows = [], typeId = null) =>
  rows.filter((f) => (typeId ? Number(f.product_type_id) === Number(typeId) : f.product_type_id == null))
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id);

/** New order of ids after moving `id` one step (dir -1 up, +1 down); null when it cannot move. */
export function moveId(ids, id, dir) {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Lowercase latin key from user input; the API requires /^[a-z][a-z0-9_]+$/ (and never ends with _other). */
export const makeKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'f_$1').slice(0, 40);
export const validKey = (k) => /^[a-z][a-z0-9_]{1,39}$/.test(k) && !k.endsWith('_other');

/** Body for POST /admin/spec-fields from the editor draft. */
export function newFieldPayload(d, categoryId, typeId) {
  const num = (v) => (v === '' || v == null ? null : Number(v));
  return {
    category_id: categoryId, product_type_id: typeId || undefined, key: d.key.trim(), type: d.type, label_ar: d.label_ar.trim(),
    unit: d.unit?.trim() || null, group_key: d.group_key || 'extra', help_ar: d.help_ar?.trim() || null,
    required: d.required ? 1 : 0, filterable: d.filterable ? 1 : 0, searchable: d.searchable ? 1 : 0,
    show_on_card: d.show_on_card ? 1 : 0, allow_other: d.allow_other ? 1 : 0, is_private: d.is_private ? 1 : 0,
    min_value: d.type === 'number' || d.type === 'range' ? num(d.min_value) : null,
    max_value: d.type === 'number' || d.type === 'range' ? num(d.max_value) : null,
  };
}
/** Body for PATCH: key, type, category and product type are immutable. */
export function updateFieldPayload(d) {
  const { key, type, category_id, product_type_id, ...rest } = newFieldPayload({ ...d, key: d.key || 'x_x' }, 0, 0);
  void key; void type; void category_id; void product_type_id;
  return rest;
}
export const emptyFieldDraft = () => ({ key: '', type: 'text', label_ar: '', unit: '', group_key: 'extra', help_ar: '', required: false, filterable: false, searchable: false, show_on_card: false, allow_other: false, is_private: false, min_value: '', max_value: '' });
export const draftFromRow = (f) => ({ ...emptyFieldDraft(), ...f, unit: f.unit || '', help_ar: f.help_ar || '', min_value: f.min_value ?? '', max_value: f.max_value ?? '', group_key: f.group_key || 'extra', required: !!+f.required, filterable: !!+f.filterable, searchable: !!+f.searchable, show_on_card: !!+f.show_on_card, allow_other: !!+f.allow_other, is_private: !!+f.is_private });
