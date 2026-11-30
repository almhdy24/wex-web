import { describe, it, expect } from 'vitest';
import { buildCustomersQuery, buildAlertsQuery, mapCustomer, mapAlert, customerOrdersLink, readList } from '../features/customers/customersLogic';

describe('customers list', () => {
  it('builds cursor queries with q (max 60) and is_active only for 0/1', () => {
    expect(buildCustomersQuery({})).toEqual({ limit: 20 });
    expect(buildCustomersQuery({ search: ' سارة ', isActive: '0', cursor: 'c' })).toEqual({ limit: 20, q: 'سارة', is_active: '0', cursor: 'c' });
    expect(buildCustomersQuery({ search: 'x'.repeat(99), isActive: 'maybe', limit: 500 }).q).toHaveLength(60);
    expect(buildCustomersQuery({ isActive: 'maybe', limit: 500 })).toEqual({ limit: 50 });
  });

  it('maps rows with orders_count and last_order_at', () => {
    expect(mapCustomer({ id: 4, name: 'سارة', phone: '0912345678', orders_count: '3', last_order_at: '2026-12-01T10:00:00Z', is_active: 1 }))
      .toMatchObject({ id: 4, ordersCount: 3, lastOrderAt: '2026-12-01T10:00:00Z', isActive: true });
    expect(mapCustomer({ id: 5, orders_count: null, is_active: 0 })).toMatchObject({ ordersCount: 0, lastOrderAt: null, isActive: false, name: '' });
  });

  it('links to orders by phone, else name', () => {
    expect(customerOrdersLink({ phone: '0912345678', name: 'سارة' })).toBe('/admin/orders?q=0912345678');
    expect(customerOrdersLink({ name: 'سارة محمد' })).toBe(`/admin/orders?q=${encodeURIComponent('سارة محمد')}`);
    expect(customerOrdersLink({})).toBe('/admin/orders');
  });

  it('reads cursor meta and ignores has_more without a cursor', () => {
    const r = readList({ data: [{ id: 1 }], meta: { next_cursor: 'n', has_more: true, total: 9 } }, mapCustomer);
    expect(r).toMatchObject({ nextCursor: 'n', hasMore: true, total: 9 });
    expect(readList({ data: [], meta: { has_more: true } }, mapCustomer).hasMore).toBe(false);
    expect(readList(undefined, mapCustomer)).toEqual({ rows: [], nextCursor: null, hasMore: false, total: null });
  });
});

describe('alerts list', () => {
  it('filters by known type only', () => {
    expect(buildAlertsQuery({ type: 'back_in_stock', cursor: 'c' })).toEqual({ limit: 20, type: 'back_in_stock', cursor: 'c' });
    expect(buildAlertsQuery({ type: 'x' })).toEqual({ limit: 20 });
  });

  it('maps rows, keys by product and type, and carries no personal fields', () => {
    const a = mapAlert({ product_id: 7, product_name: 'ديل', product_slug: 'dell', stock_quantity: 0, type: 'price_drop', waiting_count: '5', oldest_at: '2026-11-01T00:00:00Z', email: 'x@y.z' });
    expect(a).toMatchObject({ key: '7:price_drop', productName: 'ديل', waitingCount: 5, typeLabel: 'عند انخفاض السعر', stock: 0 });
    expect(JSON.stringify(a)).not.toContain('x@y.z');
    expect(mapAlert({ product_id: 7, type: 'back_in_stock' }).key).not.toBe(a.key);
  });
});
