/**
 * App-wide undo stack for admin changes. Lives outside React so it survives route changes, and is
 * cleared on logout. One entry per `key` (a newer change to the same thing replaces the older one, so
 * an undo can never restore a stale value). `run()` may resolve { failed: n } to report partial results.
 */
const MAX = 5;
let entries = [];
let seq = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l(entries));

export const undoStore = {
  push({ key = null, label, run, ttlMs = 12000 }) {
    seq += 1;
    entries = entries.filter((e) => !(key && e.key === key));
    entries = [...entries, { id: seq, key, label, run, ttlMs, at: Date.now() }].slice(-MAX);
    emit();
    return seq;
  },
  remove(id) { entries = entries.filter((e) => e.id !== id); emit(); },
  clear() { if (entries.length) { entries = []; emit(); } },
  list() { return entries; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

/** Runs fn(item) one at a time (sequential, gentle on the server); returns per-item results. */
export async function runSequential(items, fn) {
  const ok = [];
  const failed = [];
  for (const item of items) {
    try { await fn(item); ok.push(item); } catch (error) { failed.push({ item, error }); }
  }
  return { ok, failed };
}
