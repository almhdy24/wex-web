// Last used spec values per category: a new product of the same category starts from them (one tap to change).
// Identity or per-item values are never remembered (model, serial, battery health, free text, private fields).
const KEY = (type, sub) => `wex.admin.productDefaults.${type}${sub ? `.${sub}` : ''}`;
const SKIP = new Set(['model', 'cpu_model', 'gpu_model', 'battery_health', 'imei', 'serial_number', 'included_items', 'compat_models']);

const store = () => { try { return window.localStorage; } catch { return null; } };

/** Remembers the choice-type spec values and the condition of a saved product. */
export function rememberDefaults(form, fields = []) {
  if (!form.type) return;
  const specs = {};
  fields.forEach((f) => {
    if (f.is_private || SKIP.has(f.key) || !['select', 'multiselect', 'boolean'].includes(f.type)) return;
    const v = form.specs[f.key];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length) || v === 'other') return;
    specs[f.key] = v;
  });
  try { store()?.setItem(KEY(form.type, form.subcategory), JSON.stringify({ specs, condition: form.condition, condition_grade: form.condition_grade })); } catch { /* storage is optional */ }
}

export function loadDefaults(type, sub = '') {
  if (!type) return { specs: {} };
  try {
    const raw = JSON.parse(store()?.getItem(KEY(type, sub)) || 'null');
    return raw && typeof raw === 'object' && raw.specs && typeof raw.specs === 'object' ? raw : { specs: {} };
  } catch { return { specs: {} }; }
}

/** Remembered values for keys the schema has and the form has not filled yet. */
export function applyDefaults(specs = {}, defaults = {}, fields = []) {
  const keys = new Set(fields.map((f) => f.key));
  const out = {};
  Object.entries(defaults.specs || {}).forEach(([k, v]) => { if (keys.has(k) && (specs[k] === undefined || specs[k] === '')) out[k] = v; });
  return out;
}
