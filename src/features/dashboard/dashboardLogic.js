/**
 * Dashboard 'اليوم' action queue: pure helpers (no React, no network).
 *
 * Hosting budget (docs/HOSTING-LIMITS.md): the page loads with at most 5 requests and never polls.
 * Counts come from GET /admin/dashboard (orders_by_status, pending_reviews_count, low stock);
 * the two time-based tiles (lock expiring soon, review older than the SLA) are computed from ONE
 * bounded page of the matching status each, because the API has no server-side filter for them.
 * Every tile deep-links to /admin/orders with query params the orders page honours:
 *   status, q, delivery_type, date=today, lock=soon, sla=over
 */

import { filterByCapability } from '../staff/permissions';

export const LOCK_SOON_MINUTES = 60;
export const DEFAULT_REVIEW_SLA_HOURS = 72;
/** Server timezone shown to staff; stored values stay UTC. */
export const SHOP_TIME_ZONE = 'Africa/Khartoum';

/** Builds '/admin/orders?...' keeping only non-empty params in a stable order. */
export function ordersLink(params = {}) {
  const order = ['status', 'q', 'delivery_type', 'date', 'lock', 'sla'];
  const qs = new URLSearchParams();
  order.forEach((k) => {
    const v = params[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
  });
  const s = qs.toString();
  return `/admin/orders${s ? `?${s}` : ''}`;
}

const toMs = (v) => {
  if (!v) return NaN;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? NaN : t;
};

/** True when an unpaid order's price lock ends within `minutes` (and has not ended yet). */
export function isLockExpiringSoon(order, now = Date.now(), minutes = LOCK_SOON_MINUTES) {
  if (!order || order.status !== 'pending_payment') return false;
  const end = toMs(order.lock_expires_at || order.expires_at);
  if (Number.isNaN(end)) return false;
  return end > now && end - now <= minutes * 60 * 1000;
}

/** Reference time of the review wait: newest proof upload, else the order creation. */
export function reviewStartedAt(order) {
  const proofs = order?.proofs || order?.payment_proofs || [];
  const times = proofs.map((p) => toMs(p.uploaded_at || p.created_at)).filter((t) => !Number.isNaN(t));
  if (times.length) return Math.max(...times);
  const created = toMs(order?.created_at);
  return Number.isNaN(created) ? NaN : created;
}

/** True when a payment_review order has waited longer than the review SLA (hours). */
export function isReviewOverSla(order, slaHours = DEFAULT_REVIEW_SLA_HOURS, now = Date.now()) {
  if (!order || order.status !== 'payment_review') return false;
  const start = reviewStartedAt(order);
  if (Number.isNaN(start)) return false;
  const sla = Number(slaHours) > 0 ? Number(slaHours) : DEFAULT_REVIEW_SLA_HOURS;
  return now - start > sla * 3600 * 1000;
}

/** Date key YYYY-MM-DD of an instant in Africa/Khartoum. */
export function khartoumDateKey(value) {
  const t = value instanceof Date ? value.getTime() : toMs(value);
  if (Number.isNaN(t)) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
}

/**
 * Applies the dashboard-only filters (date/lock/sla) to an already fetched page of orders.
 * Returns the same array when no such filter is set.
 */
export function applyQueueFilters(orders, { date, lock, sla } = {}, { slaHours, now = Date.now() } = {}) {
  let out = orders || [];
  if (date === 'today') {
    const today = khartoumDateKey(new Date(now));
    out = out.filter((o) => khartoumDateKey(o.created_at) === today);
  }
  if (lock === 'soon') out = out.filter((o) => isLockExpiringSoon(o, now));
  if (sla === 'over') out = out.filter((o) => isReviewOverSla(o, slaHours, now));
  return out;
}

/** review_sla_hours from settings (admin) or the dashboard payload (staff), 1-720; 72 only when neither is known. */
export function resolveSlaHours(settings, dash) {
  for (const v of [settings?.review_sla_hours, dash?.review_sla_hours]) {
    const h = Number(v);
    if (Number.isInteger(h) && h >= 1 && h <= 720) return h;
  }
  return DEFAULT_REVIEW_SLA_HOURS;
}

/**
 * Exchange rate object to show, or null. The API omits exchange_rate for staff (API 1.12), so a missing
 * object means 'not allowed': the card and the header chip are hidden instead of calling an admin-only
 * endpoint. Even for an admin role a missing object hides them.
 */
export function visibleExchangeRate(role, dash) {
  if (role !== 'admin') return null;
  const r = dash?.exchange_rate;
  return r && typeof r === 'object' ? r : null;
}

const n = (v) => {
  const x = Number(v);
  return Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
};

/**
 * Builds the ordered tile list. `urgent` tiles are the ones that need action now (count > 0),
 * `info` tiles are small totals. Back-in-stock requests have no admin endpoint (see report), so
 * no tile is invented for them.
 *
 * @param {object} input
 *   dash: GET /admin/dashboard data; unpaidPage / reviewPage: orders arrays (bounded pages) or null
 *   when that request failed; settings: {review_sla_hours}
 */
export function buildActionQueue({ dash, unpaidPage = null, reviewPage = null, counts = null, settings = {}, now = Date.now(), role = 'admin' } = {}) {
  const byStatus = dash?.orders_by_status || {};
  const slaHours = resolveSlaHours(settings, dash);
  // `counts` are exact server totals (orders list with lock_before / sla_hours, limit 1); the page arrays
  // are the older bounded-page fallback.
  const lockSoon = counts ? counts.lockSoon ?? null : unpaidPage ? unpaidPage.filter((o) => isLockExpiringSoon(o, now)).length : null;
  const overSla = counts ? counts.overSla ?? null : reviewPage ? reviewPage.filter((o) => isReviewOverSla(o, slaHours, now)).length : null;
  const lowStock = Array.isArray(dash?.low_stock_products) ? dash.low_stock_products.length : 0;

  const urgent = [
    { id: 'receipts', label: 'إشعارات تحويل بانتظار المراجعة', count: n(dash?.pending_reviews_count), to: ordersLink({ status: 'payment_review' }), tone: 'danger' },
    { id: 'sla', label: 'مراجعات تجاوزت المهلة', hint: `أكثر من ${slaHours} ساعة`, count: overSla, to: ordersLink({ status: 'payment_review', sla: 'over' }), tone: 'danger' },
    { id: 'lock', label: 'تثبيت السعر ينتهي قريباً', hint: `خلال ${LOCK_SOON_MINUTES} دقيقة`, count: lockSoon, to: ordersLink({ status: 'pending_payment', lock: 'soon' }), tone: 'warning' },
    { id: 'prepare', label: 'طلبات مؤكدة للتجهيز', count: n(byStatus.confirmed), to: ordersLink({ status: 'confirmed' }), tone: 'warning' },
    { id: 'expired', label: 'طلبات منتهية الصلاحية بلا دفع', count: n(byStatus.expired), to: ordersLink({ status: 'expired' }), tone: 'neutral' },
    { id: 'alerts', label: 'طلبات الإشعار عند التوفر', hint: 'منتجات ينتظرها عملاء', count: counts ? counts.alerts ?? null : 0, to: '/admin/alerts', tone: 'neutral' },
    { id: 'stock', label: 'أجهزة على وشك النفاد', count: lowStock, to: '/admin/products?stock=low_stock', tone: 'warning', cap: 'products.manage' },
  ];

  const info = [
    { id: 'today', label: 'طلبات اليوم', count: n(dash?.today_orders?.count), to: ordersLink({ date: 'today' }) },
    { id: 'ready', label: 'جاهزة للاستلام', count: n(byStatus.ready_for_pickup), to: ordersLink({ status: 'ready_for_pickup' }) },
    { id: 'delivery', label: 'خرجت للتوصيل', count: n(byStatus.out_for_delivery), to: ordersLink({ status: 'out_for_delivery' }) },
  ];

  return { urgent: filterByCapability(urgent, role), info, slaHours };
}

/** Tiles to show first: those with a count above zero; null counts (failed request) stay visible. */
export function visibleUrgent(tiles) {
  return (tiles || []).filter((t) => t.count === null || t.count > 0);
}
