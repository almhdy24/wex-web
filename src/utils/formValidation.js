// Shared rules of the admin forms (products, offers, coupons, categories, pages, settings):
//  - no error before a field is touched (blur) or Save/Publish is tapped; never while typing; a draft never validates
//  - one summary line in the action bar, tapping it opens the collapsed section and focuses the first invalid field
//  - unknown server errors show one calm Arabic line (plus the reference id), never raw JSON or English

/** "ينقص حقل واحد" / "ينقص حقلان" / "ينقص 3 حقول" / "ينقص 12 حقلاً" (Western digits). */
export function missingSummary(n) {
  if (!(n > 0)) return '';
  if (n === 1) return 'ينقص حقل واحد';
  if (n === 2) return 'ينقص حقلان';
  if (n <= 10) return `ينقص ${n} حقول`;
  return `ينقص ${n} حقلاً`;
}

const hasArabic = (t) => /[؀-ۿ]/.test(String(t || ''));
export const CALM_SERVER_LINE = 'تعذر الحفظ. جرّب مرة أخرى، وإن تكرر ذلك أرسل رقم المرجع للدعم';

/** One short Arabic line for a server error whose text is not safe to show as it is. */
export function calmServerMessage(message) {
  const m = String(message || '');
  return hasArabic(m) && !/[{}[\]"]|https?:|HTTP|Error|Exception/.test(m) ? m : CALM_SERVER_LINE;
}

/** The first key of `order` (or of the errors) that has a message. */
export function firstInvalidKey(errors = {}, order = []) {
  const bad = (k) => Boolean(errors[k]);
  return order.find(bad) || Object.keys(errors).find(bad) || null;
}

const esc = (k) => String(k).replace(/"/g, '\\"');

/**
 * Scrolls to and focuses the field `key` (a data-field name or an element id), first opening any collapsed region
 * around it (a button with aria-expanded="false" controlling the hidden ancestor).
 */
export function focusInvalidField(key, root = document) {
  if (!key) return false;
  const find = () => root.querySelector(`[data-field="${esc(key)}"]`) || root.getElementById?.(key) || document.getElementById(key);
  let el = find();
  if (!el) return false;
  for (let guard = 0; guard < 4; guard += 1) {
    const hidden = el.closest('[hidden]');
    if (!hidden) break;
    const opener = hidden.id ? document.querySelector(`[aria-controls="${esc(hidden.id)}"][aria-expanded="false"]`) : null;
    if (!opener) break;
    opener.click();
  }
  el = find() || el;
  el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  const target = el.matches?.('input,select,textarea,button') ? el : el.querySelector?.('input:not([type=hidden]),select,textarea,button');
  target?.focus?.({ preventScroll: true });
  return true;
}

/**
 * For forms without per-field data-field markers (offers, coupons, categories, settings): after a failed Save, scroll to
 * and focus the control of the first field message in the form (a role="alert" inside `.field`-like wrappers), so the
 * red toast is never the only hint.
 */
export function focusFirstFieldMessage(root = document) {
  const alerts = [...root.querySelectorAll('[role="alert"]')].filter((a) => !a.closest('[data-toast],[aria-live]') && a.textContent.trim());
  for (const a of alerts) {
    const box = a.parentElement;
    const target = box?.querySelector?.('input:not([type=hidden]),select,textarea,button[aria-haspopup],[role=radiogroup] button,[role=group] button');
    if (target) {
      target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      target.focus?.({ preventScroll: true });
      return true;
    }
  }
  return false;
}
