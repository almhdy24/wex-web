// Version guard: the admin asks GET /version once and compares the API's feature keys with the keys this admin build
// needs. A missing key gives ONE calm line (More screen and the affected form) instead of silent 404s after a partial
// upload. Keys come from wex-api VersionController::FEATURES; add one here in the same round that starts using it.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { REQUIRED_FEATURES } from './requiredFeatures.js';

export { REQUIRED_FEATURES };

/** Which required features each screen relies on (for the per-form line). */
export const FORM_FEATURES = { product: ['spec_os_editions', 'spec_option_add'] };

let pending = null;
let cached = null;

/** {known, features:Set, commit, builtAt, specEngine}. A 404 means an API older than the version endpoint. */
export function loadCapabilities() {
  if (cached) return Promise.resolve(cached);
  if (pending) return pending;
  pending = api.get('/version', { timeoutMs: 8000 })
    .then((r) => {
      const d = r?.data || {};
      cached = { known: true, features: new Set(Array.isArray(d.features) ? d.features : []), commit: d.commit || null, builtAt: d.built_at || null, specEngine: Boolean(d.spec_engine) };
      return cached;
    })
    .catch((e) => {
      // 404: the server predates /version, so it has none of the keys. Anything else (offline, 5xx): unknown, no line.
      const res = e?.status === 404
        ? { known: true, features: new Set(), commit: null, builtAt: null, specEngine: false, old: true }
        : { known: false, features: new Set(), commit: null, builtAt: null, specEngine: false };
      if (res.known) cached = res;
      return res;
    })
    .finally(() => { pending = null; });
  return pending;
}

export function _resetCapabilities() { pending = null; cached = null; }

/** Required keys the server lacks (empty while unknown, so a network problem never claims a mismatch). */
export function missingFeatures(caps, keys = Object.keys(REQUIRED_FEATURES)) {
  if (!caps?.known) return [];
  return keys.filter((k) => REQUIRED_FEATURES[k] && !caps.features.has(k));
}

/** The one line, or '' when nothing is missing. */
export function mismatchLine(missing) {
  if (!missing.length) return '';
  const what = missing.map((k) => REQUIRED_FEATURES[k]).join('، ');
  return `الخادم لا يدعم بعد: ${what}. يلزم رفع تحديث ملفات الـ API (راجع قائمة النشر).`;
}

/** True when a custom option can be saved to the shared list (engine field with an id, server has the route). */
export function canSaveSharedOption(caps, field) {
  return Boolean(caps?.known && caps.features.has('spec_option_add') && caps.specEngine && Number.isInteger(Number(field?.id)) && Number(field.id) > 0);
}

export function useCapabilities() {
  const [caps, setCaps] = useState(cached);
  useEffect(() => {
    let live = true;
    loadCapabilities().then((c) => { if (live) setCaps(c); });
    return () => { live = false; };
  }, []);
  return caps;
}
