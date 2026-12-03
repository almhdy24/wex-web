import { useEffect, useState } from 'react';
import { catalogApi } from '../api/catalog';
import { promotionsApi } from '../api/promotions';

/**
 * @typedef {object} AppConfig
 * @property {string} whatsapp_number digits only, may be ''
 * @property {number} price_lock_hours
 * @property {Record<string, boolean>} feature_flags
 * @property {Record<string, {open: string, close: string}|null>|null} store_hours
 */

/** @type {AppConfig} */
const DEFAULTS = { whatsapp_number: '', price_lock_hours: 4, feature_flags: {}, store_hours: null };

/**
 * GET /app-config (cached 5 minutes in memory, 60 s HTTP). Failure is silent: defaults are used and the
 * features that need the value (WhatsApp links) simply do not render.
 * @returns {{config: AppConfig, loaded: boolean}}
 */
export function useAppConfig() {
  const [state, setState] = useState({ config: DEFAULTS, loaded: false });
  useEffect(() => {
    let alive = true;
    catalogApi.getAppConfig()
      .then((res) => {
        promotionsApi.noteVersion(res?.data?.promotions_version);
        if (alive) setState({ config: { ...DEFAULTS, ...(res?.data || {}) }, loaded: true });
      })
      .catch(() => {
        if (alive) setState({ config: DEFAULTS, loaded: true });
      });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Feature flags default to on when the API does not mention them. */
export function flagOn(config, name) {
  return config?.feature_flags?.[name] !== false;
}
