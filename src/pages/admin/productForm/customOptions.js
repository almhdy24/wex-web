// Custom choice values are LOCAL-FIRST: adding one applies it to the product at once (no server round trip), remembers
// it per category on this device (offered as a chip next time), and, only when the server can take it (engine field with
// an id and the option route present, see src/admin/capabilities.js), saves it to the shared list in the background,
// retried silently. A failure never blocks the form and never shows a red error.
import { adminApi } from '../../../api/admin';
import { canonicalOption } from '../../../data/laptopCatalog';
import { OTHER } from './specModel';

const MEMORY_KEY = 'wex_admin_custom_options_v1';
const QUEUE_KEY = 'wex_admin_option_queue_v1';
const MAX_PER_FIELD = 8;
const RETRY_MS = [4000, 30000, 120000];

const norm = (t) => String(t ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const read = (k, d) => {
  try { const raw = window.localStorage.getItem(k); return raw ? JSON.parse(raw) : d; } catch { return d; }
};
const write = (k, v) => {
  try { window.localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable: the value still applies */ }
};

/**
 * What adding `text` to `field` means, without any I/O.
 * kind: option (an existing option) | other (the field's "other" + its free text) | text (a text field) |
 *       base (a server without the value: the plain parent value, e.g. Windows 11 for Windows 11 Pro) | local (kept on
 *       this device only). `note` is a neutral sentence for the cases that are not a plain selection.
 */
export function resolveCustom(field, text) {
  const typed = String(text ?? '').trim().replace(/\s+/g, ' ');
  const canon = canonicalOption(field.key, typed);
  const label = canon?.label || typed;
  const options = field.options || [];
  const hit = options.find((o) => (canon && String(o.value) === String(canon.value)) || norm(o.label) === norm(label) || norm(o.label) === norm(typed));
  if (hit) return { kind: 'option', value: String(hit.value), label: hit.label || label };
  if (field.type === 'text' || field.type === 'textarea') return { kind: 'text', value: canon ? canon.value : label, label };
  if (field.allow_other) return { kind: 'other', value: OTHER, other: label, label };
  const base = canon?.base ? options.find((o) => String(o.value) === String(canon.base)) : null;
  if (base) {
    return { kind: 'base', value: String(base.value), label, note: `اختير ${base.label} مؤقتاً لأن الخادم لا يعرف «${label}» بعد. القيمة محفوظة في هذا المتصفح.` };
  }
  return { kind: 'local', value: null, label, note: `حُفظ «${label}» في هذا المتصفح، ويمكن اختياره بعد تحديث الخادم.` };
}

/** Spec patch for a resolved custom value (`current` = the field's current value, for multiselects). */
export function patchFor(field, r, current) {
  if (r.value === null) return {};
  if (field.type === 'multiselect') {
    const list = Array.isArray(current) ? current.map(String) : [];
    const patch = { [field.key]: [...new Set([...list, String(r.value)])] };
    if (r.kind === 'other') patch[`${field.key}_other`] = r.other;
    return patch;
  }
  const patch = { [field.key]: r.value };
  if (r.kind === 'other') patch[`${field.key}_other`] = r.other;
  return patch;
}

/** Remembers a custom value for this category and field (newest first, no duplicates, at most 8). */
export function rememberCustom(scope, key, label) {
  if (!scope || !key || !String(label || '').trim()) return;
  const all = read(MEMORY_KEY, {});
  const byScope = all[scope] || {};
  const list = (byScope[key] || []).filter((x) => norm(x) !== norm(label));
  byScope[key] = [String(label).trim(), ...list].slice(0, MAX_PER_FIELD);
  all[scope] = byScope;
  write(MEMORY_KEY, all);
}

/** Remembered custom values for this category and field that are not already offered as options. */
export function customChips(scope, field) {
  if (!scope || !field?.key) return [];
  const list = read(MEMORY_KEY, {})?.[scope]?.[field.key] || [];
  const have = new Set((field.options || []).map((o) => norm(o.label)));
  return list.filter((l) => !have.has(norm(l)));
}

// ---- optional background save to the shared options list
const timers = new Map();

/** Queues `label` for field `fieldId` and tries now; retries 4 s, 30 s, 2 min, then on the next start. Silent. */
export function queueSharedSave(fieldId, label, { onSaved } = {}) {
  const id = Number(fieldId);
  if (!Number.isInteger(id) || id <= 0 || !String(label || '').trim()) return;
  const q = read(QUEUE_KEY, []).filter((x) => !(x.fieldId === id && norm(x.label) === norm(label)));
  q.push({ fieldId: id, label: String(label).trim(), tries: 0 });
  write(QUEUE_KEY, q);
  flushQueue({ onSaved });
}

/** Sends every queued option once (used at start and by the retry timers). Never throws. */
export async function flushQueue({ onSaved } = {}) {
  const q = read(QUEUE_KEY, []);
  for (const item of q) {
    const k = `${item.fieldId}|${norm(item.label)}`;
    if (timers.get(k) === 'busy') continue;
    timers.set(k, 'busy');
    try {
      await adminApi.addFieldOption(item.fieldId, item.label, { timeoutMs: 15000 });
      write(QUEUE_KEY, read(QUEUE_KEY, []).filter((x) => !(x.fieldId === item.fieldId && norm(x.label) === norm(item.label))));
      timers.delete(k);
      onSaved?.(item);
    } catch (e) {
      timers.delete(k);
      const left = read(QUEUE_KEY, []);
      const cur = left.find((x) => x.fieldId === item.fieldId && norm(x.label) === norm(item.label));
      // a 4xx other than 408/429 will not get better by retrying: drop it (the value is still on the product)
      if (!cur || (e?.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429)) {
        write(QUEUE_KEY, left.filter((x) => x !== cur));
        continue;
      }
      cur.tries += 1;
      write(QUEUE_KEY, left);
      const wait = RETRY_MS[cur.tries - 1];
      if (wait && typeof window !== 'undefined') window.setTimeout(() => flushQueue({ onSaved }), wait);
    }
  }
}

export const pendingSharedCount = () => read(QUEUE_KEY, []).length;
export const _keys = { MEMORY_KEY, QUEUE_KEY };
