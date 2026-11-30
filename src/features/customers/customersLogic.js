/**
 * Read-only customers (GET /admin/customers) and back-in-stock/price-drop demand (GET /admin/alerts).
 * Pure helpers: query builders and row mappers. Both lists are cursor paged (meta.next_cursor, has_more).
 * Alerts never carry user ids or emails (API 1.11), so nothing personal is rendered for them.
 */
export const LIST_LIMIT = 20;
export const MAX_Q = 60;

export function buildCustomersQuery({ search = '', isActive = '', cursor = '', limit = LIST_LIMIT } = {}) {
  const p = { limit: Math.min(50, Math.max(1, Number(limit) || LIST_LIMIT)) };
  const q = String(search).trim().slice(0, MAX_Q);
  if (q) p.q = q;
  if (isActive === '0' || isActive === '1') p.is_active = isActive;
  if (cursor) p.cursor = cursor;
  return p;
}

/** Orders list filtered to this customer: the orders `q` matches phone, order number and name. */
export function customerOrdersLink(c) {
  const key = String(c?.phone || c?.name || '').trim();
  return key ? `/admin/orders?q=${encodeURIComponent(key)}` : '/admin/orders';
}

export function mapCustomer(row = {}) {
  const orders = Number(row.orders_count);
  return {
    id: row.id,
    name: row.name || '',
    phone: row.phone || '',
    email: row.email || '',
    ordersCount: Number.isFinite(orders) && orders > 0 ? Math.floor(orders) : 0,
    lastOrderAt: row.last_order_at || null,
    isActive: Number(row.is_active) === 1 || row.is_active === true,
    createdAt: row.created_at || null,
  };
}

export const ALERT_TYPES = {
  back_in_stock: 'عند التوفر',
  price_drop: 'عند انخفاض السعر',
};

export function buildAlertsQuery({ type = '', cursor = '', limit = LIST_LIMIT } = {}) {
  const p = { limit: Math.min(50, Math.max(1, Number(limit) || LIST_LIMIT)) };
  if (type in ALERT_TYPES) p.type = type;
  if (cursor) p.cursor = cursor;
  return p;
}

/** Both alert types of one product share a page, so the row key is product plus type. */
export function mapAlert(row = {}) {
  const waiting = Number(row.waiting_count);
  const stock = Number(row.stock_quantity);
  return {
    key: `${row.product_id}:${row.type}`,
    productId: row.product_id,
    productName: row.product_name || '',
    productSlug: row.product_slug || '',
    type: row.type,
    typeLabel: ALERT_TYPES[row.type] || 'تنبيه',
    waitingCount: Number.isFinite(waiting) && waiting > 0 ? Math.floor(waiting) : 0,
    oldestAt: row.oldest_at || null,
    stock: Number.isFinite(stock) ? stock : null,
  };
}

export function readList(res, mapRow) {
  const meta = res?.meta || {};
  const next = meta.next_cursor || null;
  const total = meta.total !== undefined && meta.total !== null && Number.isFinite(Number(meta.total)) ? Number(meta.total) : null;
  return {
    rows: (Array.isArray(res?.data) ? res.data : []).map(mapRow),
    nextCursor: next,
    hasMore: Boolean(meta.has_more) && Boolean(next),
    total,
  };
}
