/**
 * Client identity sent on EVERY API request (wex-api error lookup):
 * X-Request-Id (32 lowercase hex, new per request, shown in the error dialog), X-App-Version, X-Platform.
 */
/* global __WEX_BUILD_ID__ */

const VERSION_MAX = 20;

/** 32 lowercase hex characters from crypto.getRandomValues (never Math.random). */
export function newRequestId() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/** '<package version>-<commit>' from the build, e.g. 1.0.0-ab12cd3. */
export function getAppVersion() {
  const id = typeof __WEX_BUILD_ID__ !== 'undefined' ? __WEX_BUILD_ID__ : 'dev';
  return String(id).slice(0, VERSION_MAX);
}

/** 'admin' inside the admin PWA (any /admin route), else 'web'. */
export function getPlatform() {
  const path = typeof window !== 'undefined' ? window.location?.pathname || '' : '';
  return /^\/admin(\/|$)/.test(path) ? 'admin' : 'web';
}

export function clientHeaders(requestId = newRequestId()) {
  return { 'X-Request-Id': requestId, 'X-App-Version': getAppVersion(), 'X-Platform': getPlatform() };
}

/** Khartoum local time as ISO 8601 with offset, 24 h, Western digits: 2026-12-02T17:31:07+02:00. */
export function khartoumIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Khartoum', hourCycle: 'h23', numberingSystem: 'latn',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+02:00`;
}
