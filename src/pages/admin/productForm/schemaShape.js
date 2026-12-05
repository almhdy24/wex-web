// Makes any spec-schema answer renderable: the engine shape ({type, options, allow_other, max_length, is_private}) and the
// legacy shape the API returns while its spec engine is empty ({input: segmented|select|multi|number|text|boolean, max}).
// Core laptop/phone choice fields that arrive without options get the built-in lists, so the form never shows a bare
// text box for them. Pure and idempotent.
import { FALLBACK_OPTIONS } from '../../../data/fallbackOptions';

const FROM_INPUT = { segmented: 'select', select: 'select', multi: 'multiselect', number: 'number', text: 'text', boolean: 'boolean', range: 'range', textarea: 'textarea' };
const TYPES = new Set(['text', 'textarea', 'number', 'select', 'multiselect', 'boolean', 'range']);

export function normalizeField(f, productType) {
  if (!f || typeof f !== 'object') return f;
  const out = { ...f };
  if (!TYPES.has(out.type)) out.type = FROM_INPUT[out.input] || (Array.isArray(out.options) && out.options.length ? 'select' : 'text');
  if (!('_legacy' in out) && !f.type && f.input) out._legacy = true;
  if (!Array.isArray(out.options)) out.options = [];
  if (out.max_length == null && out.type === 'text' && Number(out.max) > 0) out.max_length = Number(out.max);
  const core = FALLBACK_OPTIONS[productType]?.[out.key];
  const choice = out.type === 'select' || out.type === 'multiselect';
  if (core && out.options.length === 0 && (choice || out.type === 'text')) {
    out.type = core.type;
    out.options = core.options.map((o) => ({ ...o, is_active: true, is_custom: false }));
    if (out.allow_other === undefined) out.allow_other = core.allow_other;
    out._fallback = true;
  }
  return out;
}

/** One schema item (or a list of them) -> the same with every field and per-type field list normalized. */
export function normalizeSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const type = s.type;
  const fix = (list) => (Array.isArray(list) ? list.map((f) => normalizeField(f, type)) : []);
  return {
    ...s,
    fields: fix(s.fields),
    ...(Array.isArray(s.types) ? { types: s.types.map((t) => ({ ...t, fields: fix(t.fields) })) } : {}),
  };
}
export const normalizeSchemas = (list) => (Array.isArray(list) ? list.map(normalizeSchema) : []);

/** Diagnostics for the form: which fields came from the built-in lists, and whether the server used the legacy shape. */
export function schemaDiagnostics(fields = []) {
  return {
    fallbackKeys: fields.filter((f) => f._fallback).map((f) => f.label || f.key),
    legacy: fields.some((f) => f._legacy),
  };
}
