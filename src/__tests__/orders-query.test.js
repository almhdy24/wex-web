import { describe, it, expect, vi } from 'vitest';
import {
  buildOrdersQuery, presetRange, validateDateRange, readCursorPage, appendRows, exportFilters, countActiveFilters, normalizeSla,
} from '../features/orders/orderQuery';
import { collectPages, reportExport } from '../features/export/exportLogic';

// 2026-12-10T10:00:00Z is 12:00 in Khartoum (UTC+2)
const NOW = Date.UTC(2026, 11, 10, 10, 0, 0);

describe('orders query builder', () => {
  it('defaults to cursor mode with a limit and omits empty filters', () => {
    expect(buildOrdersQuery({}, NOW)).toEqual({ limit: 20 });
  });

  it('maps filters to server params and sends q for names and phones alike', () => {
    const q = buildOrdersQuery({ status: 'confirmed', deliveryType: 'pickup', search: '  أحمد ', hasCoupon: '1', cursor: 'abc' }, NOW);
    expect(q).toEqual({ status: 'confirmed', delivery_type: 'pickup', q: 'أحمد', has_coupon: '1', limit: 20, cursor: 'abc' });
  });

  it('caps q at 60 characters and limit at 50', () => {
    const q = buildOrdersQuery({ search: 'x'.repeat(90), limit: 500 }, NOW);
    expect(q.q).toHaveLength(60);
    expect(q.limit).toBe(50);
  });

  it('presets use Khartoum days and explicit dates win', () => {
    expect(presetRange('today', NOW)).toEqual({ date_from: '2026-12-10', date_to: '2026-12-10' });
    expect(presetRange('7d', NOW)).toEqual({ date_from: '2026-12-04', date_to: '2026-12-10' });
    expect(buildOrdersQuery({ datePreset: '30d', dateFrom: '2026-11-01' }, NOW)).toMatchObject({ date_from: '2026-11-01' });
    expect(buildOrdersQuery({ datePreset: '30d', dateFrom: '2026-11-01' }, NOW).date_to).toBeUndefined();
  });

  it('near midnight UTC the Khartoum day is already the next one', () => {
    const late = Date.UTC(2026, 11, 10, 23, 30, 0);
    expect(presetRange('today', late).date_from).toBe('2026-12-11');
  });

  it('dashboard deep links map to lock_before and sla_hours', () => {
    const q = buildOrdersQuery({ status: 'pending_payment', lock: 'soon' }, NOW);
    expect(q.lock_before).toBe(new Date(NOW + 3600000).toISOString());
    expect(buildOrdersQuery({ sla: 'over', slaHours: 48 }, NOW).sla_hours).toBe(48);
    expect(buildOrdersQuery({ sla: 'over', slaHours: 5000 }, NOW).sla_hours).toBeUndefined();
    expect(buildOrdersQuery({ slaHours: 48 }, NOW).sla_hours).toBeUndefined();
  });

  it('validates the date range', () => {
    expect(validateDateRange('2026-12-02', '2026-12-01')).toMatch(/بعد/);
    expect(validateDateRange('2026-12-01', '2026-12-01')).toBe('');
    expect(validateDateRange('nope', '')).toMatch(/غير صالح/);
    expect(normalizeSla('72')).toBe(72);
    expect(normalizeSla('0')).toBeNull();
  });

  it('reads cursor pages and ignores has_more without a cursor', () => {
    expect(readCursorPage({ data: [{ order_number: 'A' }], meta: { next_cursor: 'c2', has_more: true, total: 7 } }))
      .toEqual({ rows: [{ order_number: 'A' }], nextCursor: 'c2', hasMore: true, total: 7 });
    expect(readCursorPage({ data: [], meta: { has_more: true } }).hasMore).toBe(false);
    expect(readCursorPage({}).total).toBeNull();
  });

  it('append de-duplicates by order number', () => {
    expect(appendRows([{ order_number: 'A' }], [{ order_number: 'A' }, { order_number: 'B' }]).map((r) => r.order_number)).toEqual(['A', 'B']);
  });

  it('export filters drop paging and cursor and keep the allowlisted filters', () => {
    const f = exportFilters({ status: 'completed', search: 'x', lock: 'soon', cursor: 'c' }, NOW);
    expect(f).toEqual({ status: 'completed', q: 'x' });
    expect(countActiveFilters({ status: 'a', search: '', lock: 'soon' })).toBe(2);
  });
});

describe('cursor export and audit', () => {
  it('collectPages follows next cursors until the last page', async () => {
    const calls = [];
    const pages = { null: { rows: [{ k: 1 }], hasMore: true, nextCursor: 'c2' }, c2: { rows: [{ k: 2 }], hasMore: false, nextCursor: null } };
    const res = await collectPages({ fetchPage: async (p, c) => { calls.push(c); return pages[c]; }, startPage: 1, limit: 50 });
    expect(calls).toEqual([null, 'c2']);
    expect(res.rows).toHaveLength(2);
  });

  it('stops when has_more is true but no cursor came back', async () => {
    const fetchPage = vi.fn(async () => ({ rows: [{ k: 1 }], hasMore: true, nextCursor: null }));
    const res = await collectPages({ fetchPage, startPage: 1 });
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(res.rows).toHaveLength(1);
  });

  it('reportExport reports only failures and never throws', async () => {
    const ok = vi.fn().mockResolvedValue({});
    const onFail = vi.fn();
    await reportExport(ok, 'orders', 12, { status: 'x' }, onFail);
    expect(ok).toHaveBeenCalledWith('orders', 12, { status: 'x' });
    expect(onFail).not.toHaveBeenCalled();
    await reportExport(vi.fn().mockRejectedValue(new Error('x')), 'orders', 1, {}, onFail);
    await reportExport(() => { throw new Error('sync'); }, 'orders', 1, {}, onFail);
    expect(onFail).toHaveBeenCalledTimes(2);
  });
});
