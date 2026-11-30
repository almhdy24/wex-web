/**
 * Query builder for GET /admin/orders (API 1.11): cursor/limit paging and server-side filters.
 * Pure functions: no React, no network. The API is the only filter; nothing is narrowed client-side.
 *
 * Filters: status, delivery_type, q (order number, phone or name), date_from/date_to (Khartoum days,
 * inclusive), lock_before (UTC instant), sla_hours (1-720), has_coupon (0|1).
 * Cursors are signed, valid 24 h and bound to the filters, so a filter change always starts without one.
 */
import { khartoumDateKey, LOCK_SOON_MINUTES } from '../dashboard/dashboardLogic';

export const ORDERS_PAGE_LIMIT = 20;
export const ORDERS_EXPORT_LIMIT = 50;
export const MAX_SEARCH_LENGTH = 60;
export const SLA_HOURS_MIN = 1;
export const SLA_HOURS_MAX = 720;

const DAY = 86400000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Date range of a preset as Khartoum day keys. Unknown preset gives {}. */
export function presetRange(preset, now = Date.now()) {
  const today = khartoumDateKey(new Date(now));
  if (preset === 'today') return { date_from: today, date_to: today };
  if (preset === '7d') return { date_from: khartoumDateKey(new Date(now - 6 * DAY)), date_to: today };
  if (preset === '30d') return { date_from: khartoumDateKey(new Date(now - 29 * DAY)), date_to: today };
  return {};
}

/** Explicit dates win over the preset. Invalid or reversed dates are dropped by the caller via validateDateRange. */
export function resolveDates({ datePreset = '', dateFrom = '', dateTo = '' } = {}, now = Date.now()) {
  if (dateFrom || dateTo) {
    const out = {};
    if (ISO_DAY.test(dateFrom)) out.date_from = dateFrom;
    if (ISO_DAY.test(dateTo)) out.date_to = dateTo;
    return out;
  }
  return presetRange(datePreset, now);
}

/** Returns an Arabic message when from is after to, else ''. */
export function validateDateRange(dateFrom, dateTo) {
  if (dateFrom && !ISO_DAY.test(dateFrom)) return 'تاريخ البداية غير صالح.';
  if (dateTo && !ISO_DAY.test(dateTo)) return 'تاريخ النهاية غير صالح.';
  if (dateFrom && dateTo && dateFrom > dateTo) return 'تاريخ البداية بعد تاريخ النهاية.';
  return '';
}

export function lockBeforeIso(now = Date.now(), minutes = LOCK_SOON_MINUTES) {
  return new Date(now + minutes * 60000).toISOString();
}

export function normalizeSla(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= SLA_HOURS_MIN && n <= SLA_HOURS_MAX ? n : null;
}

/**
 * Builds the params object. `lock === 'soon'` maps to lock_before = now + 60 min, `sla === 'over'` to
 * sla_hours = slaHours (settings.review_sla_hours). Empty values are omitted.
 */
export function buildOrdersQuery(f = {}, now = Date.now()) {
  const p = {};
  if (f.status) p.status = f.status;
  if (f.deliveryType) p.delivery_type = f.deliveryType;
  const q = String(f.search || '').trim().slice(0, MAX_SEARCH_LENGTH);
  if (q) p.q = q;
  Object.assign(p, resolveDates(f, now));
  if (f.lock === 'soon') p.lock_before = lockBeforeIso(now);
  if (f.sla === 'over') {
    const h = normalizeSla(f.slaHours);
    if (h) p.sla_hours = h;
  }
  if (f.hasCoupon === '1' || f.hasCoupon === '0') p.has_coupon = f.hasCoupon;
  const limit = Number(f.limit) > 0 ? Math.min(50, Math.floor(Number(f.limit))) : ORDERS_PAGE_LIMIT;
  p.limit = limit;
  if (f.cursor) p.cursor = f.cursor;
  return p;
}

/** Normalises a cursor response: rows, next cursor, has_more and total (null when absent). */
export function readCursorPage(res) {
  const meta = res?.meta || {};
  const next = meta.next_cursor || null;
  return {
    rows: Array.isArray(res?.data) ? res.data : [],
    nextCursor: next,
    hasMore: Boolean(meta.has_more) && Boolean(next),
    total: Number.isFinite(Number(meta.total)) && meta.total !== null && meta.total !== undefined ? Number(meta.total) : null,
  };
}

/** Appends a page to the loaded rows without duplicates (a newly created order can shift a cursor edge). */
export function appendRows(prev, next, keyOf = (r) => r.order_number) {
  const seen = new Set(prev.map(keyOf));
  return prev.concat(next.filter((r) => !seen.has(keyOf(r))));
}

/** Filters recorded by POST /admin/exports/log (allowlisted server-side; q is stored as search=true). */
export function exportFilters(f = {}, now = Date.now()) {
  const q = buildOrdersQuery({ ...f, cursor: '', limit: 50 }, now);
  delete q.limit;
  delete q.lock_before;
  return q;
}

/** Number of active filters, for the clear button. */
export function countActiveFilters(f = {}) {
  return ['status', 'deliveryType', 'search', 'datePreset', 'dateFrom', 'dateTo', 'lock', 'sla', 'hasCoupon']
    .filter((k) => String(f[k] ?? '').trim() !== '').length;
}
