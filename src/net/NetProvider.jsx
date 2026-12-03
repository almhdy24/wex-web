import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { createNetMonitor } from './monitor.js';
import { registerNetMonitor } from './evidence.js';
import { API_BASE_URL } from '../api/client';
import { useAppConfig } from '../hooks/useAppConfig';

/** @typedef {ReturnType<typeof createNetMonitor>} NetMonitor */

/** @type {React.Context<{monitor: NetMonitor|null, whatsapp: string}>} */
const NetContext = createContext({ monitor: null, whatsapp: '' });

/** Creates the one monitor for the whole app (store and admin), feeds it the browser hints and app-config thresholds. */
export function NetProvider({ children, monitor: injected }) {
  const { config } = useAppConfig();
  const monitor = useMemo(
    () => injected || createNetMonitor({ healthUrl: `${API_BASE_URL}/health` }),
    [injected],
  );

  useEffect(() => {
    registerNetMonitor(monitor);
    const onOnline = () => monitor.hint('online');
    const onOffline = () => monitor.hint('offline');
    const onVisible = () => monitor.visibilityChanged();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      registerNetMonitor(null);
      if (!injected) monitor.destroy();
    };
  }, [monitor, injected]);

  useEffect(() => { monitor.setConfig(config?.network); }, [monitor, config]);

  const value = useMemo(() => ({ monitor, whatsapp: config?.whatsapp_number || '' }), [monitor, config]);
  return <NetContext.Provider value={value}>{children}</NetContext.Provider>;
}

export function useNetContext() {
  return useContext(NetContext);
}

/** @returns {import('./monitor.js').NetState} */
export function useNetState() {
  const { monitor } = useNetContext();
  return useSyncExternalStore(
    (cb) => (monitor ? monitor.subscribe(cb) : () => {}),
    () => (monitor ? monitor.getState() : IDLE),
    () => IDLE,
  );
}

const IDLE = Object.freeze({ kind: null, since: 0, snapshotAt: null, dismissed: false });

/** Callback for the layouts' NetLine: render the saved copies and hide the line for the episode. */
export function useViewSaved() {
  const { monitor } = useNetContext();
  return useCallback(() => { monitor?.viewSaved(); }, [monitor]);
}

/**
 * Re-run a page's own fetch when the user presses retry on the network line. The handler decides whether the page needs it
 * (a page that already shows fresh data ignores it). Does nothing without a NetProvider.
 * @param {() => void} handler
 */
export function useNetRetry(handler) {
  const { monitor } = useNetContext();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => (monitor && typeof monitor.onRetry === 'function' ? monitor.onRetry(() => ref.current()) : undefined), [monitor]);
}
