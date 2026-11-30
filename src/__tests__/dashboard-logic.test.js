import { describe, it, expect } from 'vitest';
import {
  ordersLink, isLockExpiringSoon, isReviewOverSla, buildActionQueue, applyQueueFilters, khartoumDateKey, visibleUrgent,
} from '../features/dashboard/dashboardLogic';

const NOW = new Date('2026-11-30T12:00:00Z').getTime();
const iso = (ms) => new Date(ms).toISOString();

describe('dashboard deep-link builders', () => {
  it('keeps only set params in a stable order', () => {
    expect(ordersLink()).toBe('/admin/orders');
    expect(ordersLink({ lock: 'soon', status: 'pending_payment', q: '  ' })).toBe('/admin/orders?status=pending_payment&lock=soon');
    expect(ordersLink({ date: 'today' })).toBe('/admin/orders?date=today');
  });
  it('encodes free text', () => {
    expect(ordersLink({ q: 'محمد علي' })).toBe(`/admin/orders?q=${encodeURIComponent('محمد علي').replace(/%20/g, '+')}`);
  });
});

describe('time based tiles', () => {
  it('lock soon only for unpaid orders ending within the window', () => {
    expect(isLockExpiringSoon({ status: 'pending_payment', lock_expires_at: iso(NOW + 30 * 60000) }, NOW)).toBe(true);
    expect(isLockExpiringSoon({ status: 'pending_payment', lock_expires_at: iso(NOW + 3 * 3600000) }, NOW)).toBe(false);
    expect(isLockExpiringSoon({ status: 'pending_payment', lock_expires_at: iso(NOW - 1000) }, NOW)).toBe(false);
    expect(isLockExpiringSoon({ status: 'confirmed', lock_expires_at: iso(NOW + 1000) }, NOW)).toBe(false);
    expect(isLockExpiringSoon({ status: 'pending_payment' }, NOW)).toBe(false);
  });
  it('review over SLA uses the newest proof, else creation', () => {
    const old = iso(NOW - 80 * 3600000);
    expect(isReviewOverSla({ status: 'payment_review', created_at: old }, 72, NOW)).toBe(true);
    expect(isReviewOverSla({ status: 'payment_review', created_at: old, proofs: [{ uploaded_at: iso(NOW - 3600000) }] }, 72, NOW)).toBe(false);
    expect(isReviewOverSla({ status: 'confirmed', created_at: old }, 72, NOW)).toBe(false);
    expect(isReviewOverSla({ status: 'payment_review', created_at: old }, 0, NOW)).toBe(true); // bad SLA falls back to 72
  });
  it('khartoum day rolls over at 22:00 UTC (UTC+2)', () => {
    expect(khartoumDateKey('2026-11-30T22:30:00Z')).toBe('2026-12-01');
    expect(khartoumDateKey('2026-11-30T21:30:00Z')).toBe('2026-11-30');
  });
  it('applyQueueFilters filters a page', () => {
    const rows = [
      { status: 'pending_payment', lock_expires_at: iso(NOW + 600000), created_at: iso(NOW - 1000) },
      { status: 'pending_payment', lock_expires_at: iso(NOW + 9e6), created_at: iso(NOW - 5 * 86400000) },
    ];
    expect(applyQueueFilters(rows, { lock: 'soon' }, { now: NOW })).toHaveLength(1);
    expect(applyQueueFilters(rows, { date: 'today' }, { now: NOW })).toHaveLength(1);
    expect(applyQueueFilters(rows, {}, { now: NOW })).toBe(rows);
  });
});

describe('buildActionQueue roles', () => {
  it('hides the stock tile (admin-only page) from staff', () => {
    const dash = { low_stock_products: [{}] };
    expect(buildActionQueue({ dash, role: 'staff' }).urgent.some((t) => t.id === 'stock')).toBe(false);
    expect(buildActionQueue({ dash, role: 'admin' }).urgent.some((t) => t.id === 'stock')).toBe(true);
  });
});

describe('buildActionQueue', () => {
  const dash = { orders_by_status: { confirmed: 3, expired: 2, ready_for_pickup: 1 }, pending_reviews_count: 4, low_stock_products: [{}, {}], today_orders: { count: 5 } };
  it('builds tiles with deep links and counts', () => {
    const q = buildActionQueue({
      dash, now: NOW, settings: { review_sla_hours: 24 },
      unpaidPage: [{ status: 'pending_payment', lock_expires_at: iso(NOW + 600000) }],
      reviewPage: [{ status: 'payment_review', created_at: iso(NOW - 48 * 3600000) }],
    });
    const by = Object.fromEntries(q.urgent.map((t) => [t.id, t]));
    expect(by.receipts).toMatchObject({ count: 4, to: '/admin/orders?status=payment_review' });
    expect(by.sla).toMatchObject({ count: 1, to: '/admin/orders?status=payment_review&sla=over' });
    expect(by.lock).toMatchObject({ count: 1, to: '/admin/orders?status=pending_payment&lock=soon' });
    expect(by.prepare.count).toBe(3);
    expect(by.stock.count).toBe(2);
    expect(q.info.find((t) => t.id === 'today').to).toBe('/admin/orders?date=today');
  });
  it('keeps failed sub-requests visible as null and hides zero tiles', () => {
    const q = buildActionQueue({ dash: {}, now: NOW });
    expect(q.urgent.find((t) => t.id === 'lock').count).toBeNull();
    const ids = visibleUrgent(q.urgent).map((t) => t.id);
    expect(ids).toEqual(['sla', 'lock']);
  });
});

import { shouldRefresh } from '../hooks/useFocusRefresh';
describe('shouldRefresh (A18)', () => {
  it('waits a minute after the last load', () => {
    expect(shouldRefresh(1000, 30000)).toBe(false);
    expect(shouldRefresh(1000, 61001)).toBe(true);
    expect(shouldRefresh(0, 5)).toBe(true);
  });
});
