/**
 * Network state thresholds. Same table as the app. The server sends them in GET /app-config as `network`;
 * anything missing or not a positive number falls back to the bundled default.
 * @typedef {object} NetConfig
 * @property {number} slow_after_ms
 * @property {number} probe_slow_ms
 * @property {number} probe_fast_ms
 * @property {number} health_slow_ms
 * @property {number} probe_timeout_ms
 * @property {number} health_timeout_ms
 * @property {number} grace_first_ms
 * @property {number} min_display_ms
 * @property {number} back_online_min_visible_ms
 * @property {number} back_online_show_ms
 * @property {number} retry_interval_ms
 * @property {number} fail_retry_gap_ms
 * @property {number} probe_retry_gap_ms
 * @property {number} device_offline_debounce_ms
 * @property {string[]} probes
 */

/** @type {Readonly<NetConfig>} */
export const NET_DEFAULTS = Object.freeze({
  slow_after_ms: 12000,
  probe_slow_ms: 2500,
  probe_fast_ms: 1500,
  health_slow_ms: 3000,
  probe_timeout_ms: 4000,
  health_timeout_ms: 5000,
  grace_first_ms: 3000,
  min_display_ms: 4000,
  back_online_min_visible_ms: 10000,
  back_online_show_ms: 2000,
  retry_interval_ms: 30000,
  fail_retry_gap_ms: 4000,
  probe_retry_gap_ms: 2000,
  device_offline_debounce_ms: 2000,
  probes: Object.freeze([
    'https://connectivitycheck.gstatic.com/generate_204',
    'https://www.cloudflare.com/cdn-cgi/trace',
  ]),
});

/**
 * @param {unknown} remote the `network` object of /app-config (or anything)
 * @returns {NetConfig}
 */
export function resolveNetConfig(remote) {
  /** @type {Record<string, unknown>} */
  const src = remote && typeof remote === 'object' ? /** @type {Record<string, unknown>} */ (remote) : {};
  /** @type {Record<string, unknown>} */
  const out = { ...NET_DEFAULTS, probes: [...NET_DEFAULTS.probes] };
  for (const key of Object.keys(NET_DEFAULTS)) {
    if (key === 'probes') continue;
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[key] = v;
  }
  if (Array.isArray(src.probes)) {
    const urls = src.probes.filter((u) => typeof u === 'string' && /^https:\/\//.test(u));
    if (urls.length > 0) out.probes = urls;
  }
  return /** @type {NetConfig} */ (out);
}
