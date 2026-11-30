import { useCallback, useEffect, useState } from 'react';

const keyOf = (id) => `wex_admin_product_draft_v2_${id || 'new'}`;

/** localStorage draft (every access guarded) with a debounced writer; returns a restorable copy if one exists. */
export default function useLocalDraft(id, snapshot, enabled) {
  const [restorable, setRestorable] = useState(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(keyOf(id));
      setRestorable(raw ? JSON.parse(raw) : null);
    } catch { setRestorable(null); }
  }, [id]);

  useEffect(() => {
    if (!enabled) return undefined;
    const t = window.setTimeout(() => {
      try { window.localStorage.setItem(keyOf(id), JSON.stringify({ ...snapshot, ts: Date.now() })); } catch { /* quota or private mode */ }
    }, 800);
    return () => window.clearTimeout(t);
  }, [snapshot, enabled, id]);

  const clear = useCallback(() => {
    try { window.localStorage.removeItem(keyOf(id)); } catch { /* ignore */ }
    setRestorable(null);
  }, [id]);

  return { restorable, clear, dismiss: () => setRestorable(null) };
}
