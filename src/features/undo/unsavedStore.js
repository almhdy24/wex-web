/**
 * Registry of admin forms with unsaved edits, so a service-worker update never reloads over them (A43).
 * Keys are any stable value (a form element, a string id). Pure module state, cleared on route change and logout.
 */
const dirty = new Set();
const listeners = new Set();

const emit = () => listeners.forEach((l) => { try { l(dirty.size > 0); } catch { /* ignore */ } });

export function markDirty(key) {
  if (!dirty.has(key)) { dirty.add(key); emit(); }
}
export function clearDirty(key) {
  if (dirty.delete(key)) emit();
}
export function clearAllDirty() {
  if (dirty.size) { dirty.clear(); emit(); }
}
/** Forms removed from the page no longer count (an element key that is not connected is dropped). */
export function hasUnsaved() {
  dirty.forEach((k) => { if (typeof k === 'object' && k && 'isConnected' in k && !k.isConnected) dirty.delete(k); });
  return dirty.size > 0;
}
export function subscribeUnsaved(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Tracks edits inside `root`: a text/number/select/textarea edit marks its form dirty, submit or reset clears it.
 * Search boxes outside a form and file inputs are ignored. Returns a cleanup function.
 */
export function trackFormEdits(root) {
  if (!root?.addEventListener) return () => {};
  const onInput = (e) => {
    const t = e.target;
    const form = t?.form || (t?.closest ? t.closest('form') : null);
    if (!form || t.type === 'search' || t.type === 'file' || t.dataset?.noDirty !== undefined) return;
    markDirty(form);
  };
  const onDone = (e) => { if (e.target) clearDirty(e.target); };
  root.addEventListener('input', onInput, true);
  root.addEventListener('submit', onDone, true);
  root.addEventListener('reset', onDone, true);
  return () => {
    root.removeEventListener('input', onInput, true);
    root.removeEventListener('submit', onDone, true);
    root.removeEventListener('reset', onDone, true);
  };
}
