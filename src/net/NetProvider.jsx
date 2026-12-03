import React, { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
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

const IDLE = Object.freeze({ kind: null, since: 0, snapshotAt: null });
