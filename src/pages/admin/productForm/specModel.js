// Pure helpers for the schema-driven spec form (no React, no I/O).
// Field shape comes from GET /admin/spec-schema:
//   {id,key,label,type:text|textarea|number|select|multiselect|boolean|range,options:[{value,label,is_custom,is_active}],
//    unit,required,allow_other,group,help,min,max,max_length,when:{field,in},is_active,is_private}
// Spec values: select -> string, multiselect -> string[], number -> number|'' , range -> {min,max},
// boolean -> true|false, free text for "other" -> specs[`${key}_other`].

export const OTHER = 'other';
export const OTHER_SUFFIX = '_other';

export const GROUP_LABELS = {
  basic: 'الأساسيات',
  cpu: 'المعالج',
  memory: 'الذاكرة والتخزين',
  screen: 'الشاشة',
  gpu: 'كرت الشاشة',
  extra: 'تفاصيل إضافية',
  private: 'للإدارة فقط',
};
export const groupLabel = (key) => GROUP_LABELS[key] || key || GROUP_LABELS.extra;

/** Keys rendered by other sections of the form (basics / extras), never inside a spec group. */
export const BASICS_KEYS = ['model'];
export const EXTRAS_KEYS = ['included_items'];

export const isEmptyValue = (v) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0) ||
  (v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => x === '' || x == null));

const asList = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [String(v)]);

/** Conditional visibility (`when: {field, in}`); a multiselect parent matches when any item matches. */
export function isFieldVisible(field, specs = {}) {
  if (!field.when) return true;
  const cur = specs[field.when.field];
  const inList = (field.when.in || []).map(String);
  return asList(cur).some((x) => inList.includes(String(x)));
}

/** Options an admin may pick (inactive ones stay visible only when already selected). */
export function selectableOptions(field, value) {
  const chosen = asList(value).map(String);
  return (field.options || []).filter((o) => o.is_active !== false || chosen.includes(String(o.value)));
}

/** Toggle one value in a multiselect list; keeps option order, never produces duplicates. */
export function toggleMulti(list, value, order = []) {
  const cur = asList(list).map(String);
  const v = String(value);
  const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
  if (!order.length) return next;
  const rank = (x) => {
    const i = order.indexOf(x);
    return i === -1 ? order.length : i;
  };
  return [...next].sort((a, b) => rank(a) - rank(b));
}

export const selectsOther = (field, value) => Boolean(field.allow_other) && asList(value).map(String).includes(OTHER);

/**
 * Splits a schema's fields into public groups and private (admin-only) fields.
 * Hidden fields (is_active=false) are skipped unless they already hold a value.
 * @returns {{groups: {key:string,label:string,fields:object[]}[], privateFields: object[], extraFields: object[]}}
 */
export function splitFields(fields = [], specs = {}) {
  const groups = [];
  const privateFields = [];
  const extraFields = [];
  fields.forEach((f) => {
    if (f.is_active === false && isEmptyValue(specs[f.key])) return;
    if (f.is_private) return privateFields.push(f);
    if (EXTRAS_KEYS.includes(f.key)) return extraFields.push(f);
    if (BASICS_KEYS.includes(f.key)) return undefined;
    const key = f.group || 'extra';
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: groupLabel(key), fields: [] };
      groups.push(g);
    }
    g.fields.push(f);
    return undefined;
  });
  return { groups, privateFields, extraFields };
}

/** Hint shown under free-text hardware fields when the schema exposes its normalizer (e.g. 'قيقا -> GB'). */
export function normalizerHint(field) {
  const h = field?.normalizer_hint || field?.normalize_hint || field?.normalizer?.hint;
  return typeof h === 'string' && h.trim() ? h.trim() : null;
}

const numOrNull = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Cleaned spec_data for the API: visible fields only, arrays for multiselect, `_other` only when chosen. */
export function cleanSpecs(fields = [], specs = {}) {
  const out = {};
  fields.forEach((f) => {
    if (!isFieldVisible(f, specs)) return;
    const v = specs[f.key];
    if (isEmptyValue(v) && v !== false) return;
    switch (f.type) {
      case 'multiselect': {
        const list = [...new Set(asList(v).map(String))];
        if (list.length) out[f.key] = list;
        break;
      }
      case 'number': {
        const n = numOrNull(v);
        if (n !== null) out[f.key] = n;
        break;
      }
      case 'range': {
        const min = numOrNull(v?.min);
        const max = numOrNull(v?.max);
        if (min !== null && max !== null) out[f.key] = { min, max };
        break;
      }
      case 'boolean':
        if (typeof v === 'boolean') out[f.key] = v;
        break;
      default:
        out[f.key] = Array.isArray(v) ? String(v[0] ?? '') : String(v).trim();
    }
    if (f.key in out && selectsOther(f, out[f.key])) {
      const t = String(specs[f.key + OTHER_SUFFIX] ?? '').trim();
      if (t) out[f.key + OTHER_SUFFIX] = t;
    }
  });
  return out;
}

/** What to do for a missing required spec: tap an option for choices, type for the rest. */
const missingText = (f) => {
  if (f.type === 'select' || f.type === 'multiselect') return `اختر ${f.label} من الخيارات`;
  if (f.type === 'boolean') return `اختر نعم أو لا: ${f.label}`;
  if (f.type === 'range') return `اكتب الحد الأدنى والأعلى: ${f.label}`;
  return `اكتب ${f.label}`;
};

/** Arabic range copy that also reads well when min or max is missing. */
export function rangeText(f) {
  const hasMin = f.min != null;
  const hasMax = f.max != null;
  if (hasMin && hasMax) return `أدخل رقماً بين ${f.min} و ${f.max}`;
  if (hasMin) return `أدخل رقماً لا يقل عن ${f.min}`;
  if (hasMax) return `أدخل رقماً لا يزيد على ${f.max}`;
  return 'أدخل رقماً صحيحاً';
}

/** Client mirror of the server rules; keys are `spec_data.<key>` like the API's error.fields. */
export function validateSpecs(fields = [], specs = {}, { draft = false } = {}) {
  const e = {};
  if (draft) return e;
  fields.forEach((f) => {
    if (!isFieldVisible(f, specs) || f.is_active === false) return;
    const k = `spec_data.${f.key}`;
    const v = specs[f.key];
    if (isEmptyValue(v) && v !== false) {
      if (f.required) e[k] = missingText(f);
      return;
    }
    if (f.type === 'number') {
      const n = numOrNull(v);
      if (n === null || (f.min != null && n < f.min) || (f.max != null && n > f.max)) {
        e[k] = `${f.label}: ${rangeText(f)}`;
      }
    }
    if (f.type === 'range') {
      const min = numOrNull(v?.min);
      const max = numOrNull(v?.max);
      if (min === null || max === null || min > max) e[k] = `${f.label}: اكتب حداً أدنى لا يزيد على الحد الأعلى`;
    }
    if (selectsOther(f, v) && !String(specs[f.key + OTHER_SUFFIX] ?? '').trim()) {
      e[`spec_data.${f.key}${OTHER_SUFFIX}`] = `اكتب القيمة في خانة «أخرى»: ${f.label}`;
    }
  });
  return e;
}

/** Specs to copy from another device: only keys that exist in the target schema and are not private. */
export function copyableSpecs(source = {}, fields = []) {
  const allowed = new Set(fields.filter((f) => !f.is_private).map((f) => f.key));
  const out = {};
  Object.entries(source || {}).forEach(([k, v]) => {
    const base = k.endsWith(OTHER_SUFFIX) ? k.slice(0, -OTHER_SUFFIX.length) : k;
    if (allowed.has(base) && base !== 'model') out[k] = v;
  });
  return out;
}

/** Customer-facing "label: value" rows for the live preview (public, visible, non-empty fields). */
export function previewRows(fields = [], specs = {}) {
  const rows = [];
  fields.forEach((f) => {
    if (f.is_private || f.is_active === false || !isFieldVisible(f, specs)) return;
    const v = specs[f.key];
    if (isEmptyValue(v) && v !== false) return;
    const label = (val) => {
      if (String(val) === OTHER) return String(specs[f.key + OTHER_SUFFIX] || '').trim();
      return (f.options || []).find((o) => String(o.value) === String(val))?.label ?? String(val);
    };
    let text = '';
    if (f.type === 'multiselect') text = asList(v).map(label).filter(Boolean).join('، ');
    else if (f.type === 'select') text = label(v);
    else if (f.type === 'boolean') text = v ? 'نعم' : 'لا';
    else if (f.type === 'range') text = `${v.min} - ${v.max} ${f.unit || ''}`.trim();
    else if (f.type === 'number') text = `${v} ${f.unit || ''}`.trim();
    else text = String(v);
    if (text) rows.push({ key: f.key, label: f.label, value: text, card: Boolean(f.show_on_card) });
  });
  return rows;
}

const baseOf = (k) => (k.endsWith(OTHER_SUFFIX) ? k.slice(0, -OTHER_SUFFIX.length) : k);

/** Keeps the spec values whose key exists in the new field list; reports the labelled keys that would be lost. */
export function carrySpecs(specs = {}, newFields = [], oldFields = []) {
  const allowed = new Set(newFields.map((f) => f.key));
  const kept = {};
  const dropped = [];
  Object.entries(specs).forEach(([k, v]) => {
    if (allowed.has(baseOf(k))) kept[k] = v;
    else if (!isEmptyValue(v) && !k.endsWith(OTHER_SUFFIX)) dropped.push(oldFields.find((f) => f.key === k)?.label || k);
  });
  return { kept, dropped };
}

/** Stored spec keys that the current schema no longer knows (legacy data); the API would reject them. */
export function unknownSpecKeys(fields = [], specs = {}) {
  const known = new Set(fields.map((f) => f.key));
  return Object.keys(specs).filter((k) => !known.has(baseOf(k)) && !isEmptyValue(specs[k]));
}
