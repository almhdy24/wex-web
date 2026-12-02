/** Error reference lookup helpers (admin 'سجل الأخطاء'). */
import { adminAr } from '../../content/admin.ar';

const T = adminAr.errorLog;
export const REF_RE = /^[0-9a-f]{32}$/;

/** Paste friendly: trims every kind of whitespace and lowercases. */
export function normalizeRef(raw) {
  return String(raw ?? '').replace(/\s+/g, '').toLowerCase();
}

/** Arabic message for a malformed ref, '' when valid. */
export function refError(raw) {
  const ref = normalizeRef(raw);
  return REF_RE.test(ref) ? '' : T.malformed;
}

export const STATUS_OPTIONS = [
  { value: '', label: T.filterAllStatuses },
  ...Object.entries(T.statuses).map(([value, label]) => ({ value, label })),
];
export const PLATFORM_OPTIONS = [
  { value: '', label: T.filterAllPlatforms },
  ...Object.entries(T.platforms).map(([value, label]) => ({ value, label })),
];

export function platformLabel(p) {
  return T.platforms[p] || T.platforms.unknown;
}

export function statusTone(status) {
  const n = Number(status);
  if (n >= 500) return 'danger';
  if (n === 401 || n === 403) return 'warning';
  if (n === 422) return 'info';
  return 'neutral';
}

export function statusText(status) {
  return T.statuses[status] || (Number(status) >= 500 ? `${status} خطأ في الخادم` : String(status));
}

/** Query for GET /admin/error-events: only non-empty values. */
export function buildErrorQuery({ status, endpoint, dateFrom, dateTo, appVersion, platform, cursor } = {}) {
  const q = {};
  if (status) q.status = status;
  if (endpoint && endpoint.trim()) q.endpoint = endpoint.trim().replace(/^\/+/, '');
  if (dateFrom) q.date_from = dateFrom;
  if (dateTo) q.date_to = dateTo;
  if (appVersion && appVersion.trim()) q.app_version = appVersion.trim();
  if (platform) q.platform = platform;
  if (cursor) q.cursor = cursor;
  return q;
}

/** 2026/12/02 17:31:07 in Khartoum, 24 h, Western digits. */
export function formatKhartoum24(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Khartoum', hourCycle: 'h23', numberingSystem: 'latn',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(d);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
