import { useEffect, useRef } from 'react';

/** Hosting budget: a background refresh never runs more than once a minute (docs/HOSTING-LIMITS.md). */
export const MIN_REFRESH_MS = 60000;

/** Pure rule used by the hook: refresh when never loaded or when the last load is old enough. */
export function shouldRefresh(lastAt, now = Date.now(), minMs = MIN_REFRESH_MS) {
  return !lastAt || now - lastAt >= minMs;
}

/**
 * Calls `refresh` when the tab becomes visible again or the window regains focus, at most once per
 * `minMs`. There is no timer: no polling. `markLoaded()` lets a page record its own manual or
 * initial load so the focus event right after it does not refetch.
 */
export default function useFocusRefresh(refresh, { minMs = MIN_REFRESH_MS, enabled = true } = {}) {
  // The mount counts as a load: the focus event right after opening a page must not refetch (A18).
  const lastRef = useRef(Date.now());
  const fnRef = useRef(refresh);
  fnRef.current = refresh;

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;
    const maybe = () => {
      if (document.hidden) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // offline: nothing to refresh
      const now = Date.now();
      if (!shouldRefresh(lastRef.current, now, minMs)) return;
      lastRef.current = now;
      fnRef.current?.();
    };
    document.addEventListener('visibilitychange', maybe);
    window.addEventListener('focus', maybe);
    return () => {
      document.removeEventListener('visibilitychange', maybe);
      window.removeEventListener('focus', maybe);
    };
  }, [enabled, minMs]);

  return { markLoaded: () => { lastRef.current = Date.now(); } };
}
