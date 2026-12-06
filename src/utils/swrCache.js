/**
 * Stale-While-Revalidate (SWR) cache: memory first, and for PUBLIC catalog keys also localStorage, so a repeat visit
 * renders the last copy at once while the page refreshes it in the background (Round C.7: on a 600 ms link the first
 * screen no longer waits for the network).
 *
 * Persisted ONLY: public, non-personal keys (product pages, home, shop, zones, related, app-config). Orders, cart,
 * price locks and anything per user stay in memory and are never written to storage.
 * Bounded: at most MAX_ENTRIES persisted keys and MAX_BYTES per entry; the oldest go first. Every storage access is
 * guarded (private mode, quota).
 */

const memoryCache = new Map();
const STORE_KEY = 'wex_swr_v1';
const MAX_ENTRIES = 30;
const MAX_BYTES = 60_000;
/** Kept on disk at most this long; older copies are dropped instead of shown. */
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;
export const PERSISTED = /^(pdp_|home_v1$|shop_info$|shipping_zones$|related:|app-config$)/;

function readStore() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  try {
    const keys = Object.keys(store).sort((a, b) => (store[b].timestamp || 0) - (store[a].timestamp || 0));
    const kept = Object.fromEntries(keys.slice(0, MAX_ENTRIES).map((k) => [k, store[k]]));
    localStorage.setItem(STORE_KEY, JSON.stringify(kept));
  } catch {
    /* storage full or unavailable: the memory copy still works */
  }
}

export const swrCache = {
  get(key) {
    const entry = memoryCache.get(key);
    if (entry) return entry;
    if (!PERSISTED.test(key)) return null;
    const saved = readStore()[key];
    if (!saved || Date.now() - (saved.timestamp || 0) > MAX_AGE_MS) return null;
    // a disk copy is always stale: shown first, then replaced by the refresh the page starts anyway
    const restored = { ...saved, expiresAt: 0, persisted: true };
    memoryCache.set(key, restored);
    return restored;
  },
  set(key, data, ttlMs = 5 * 60 * 1000) {
    const entry = { data, timestamp: Date.now(), expiresAt: Date.now() + ttlMs };
    memoryCache.set(key, entry);
    if (!PERSISTED.test(key)) return;
    let json;
    try { json = JSON.stringify(data); } catch { return; }
    if (!json || json.length > MAX_BYTES) return;
    const store = readStore();
    store[key] = { data, timestamp: entry.timestamp };
    writeStore(store);
  },
  delete(key) {
    memoryCache.delete(key);
    if (!PERSISTED.test(key)) return;
    const store = readStore();
    if (key in store) { delete store[key]; writeStore(store); }
  },
  /** Everything, memory and disk (account deletion). */
  clear() {
    memoryCache.clear();
    try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
  },
  /**
   * Sign-in / sign-out / an anonymous visit whose refresh answers 401: drop what belongs to a person (orders, ...)
   * and keep the public catalog copies, which are the same for everyone. Clearing those on every start made each
   * anonymous visit cold (and asked /app-config twice).
   */
  clearPersonal() {
    [...memoryCache.keys()].forEach((k) => { if (!PERSISTED.test(k)) memoryCache.delete(k); });
  },
};
