import { describe, it, expect } from 'vitest';
import {
  buildAuditQuery, validateAuditDates, detailsForDisplay, ACTION_OPTIONS, ENTITY_OPTIONS, entityLabel, formatAuditSentence, actionLabel,
} from '../features/audit/auditLogic';

describe('audit query', () => {
  it('builds cursor queries with Khartoum dates, entity and action', () => {
    expect(buildAuditQuery({})).toEqual({ limit: 25 });
    expect(buildAuditQuery({ action: 'media_*', entity: 'media', dateFrom: '2026-12-01', dateTo: '2026-12-09', cursor: 'c' }))
      .toEqual({ limit: 25, action: 'media_*', entity: 'media', date_from: '2026-12-01', date_to: '2026-12-09', cursor: 'c' });
  });

  it('keeps comma lists, trims, and caps them at 10 items', () => {
    expect(buildAuditQuery({ action: ' orders_exported , products_exported ' }).action).toBe('orders_exported,products_exported');
    const many = Array.from({ length: 14 }, (_, i) => `a${i}`).join(',');
    expect(buildAuditQuery({ action: many }).action.split(',')).toHaveLength(10);
  });

  it('drops malformed dates and validates order', () => {
    expect(buildAuditQuery({ dateFrom: '1/2/2026' }).date_from).toBeUndefined();
    expect(validateAuditDates('2026-12-09', '2026-12-01')).toMatch(/بعد/);
    expect(validateAuditDates('2026-12-01', '2026-12-01')).toBe('');
  });

  it('offers email, reviewer, media, coupon and export filters and Arabic entity names', () => {
    const values = ACTION_OPTIONS.map((o) => o.value);
    expect(values).toEqual(expect.arrayContaining(['email_*', 'reviewer_*', 'media_*', 'coupon_*', 'orders_exported,products_exported']));
    expect(ENTITY_OPTIONS.map((o) => o.value)).toContain('email');
    expect(entityLabel('email')).toBe('البريد');
    expect(entityLabel('user')).toBe('المستخدمون');
    expect(entityLabel('zzz')).toBe('أخرى');
    expect(actionLabel('orders_exported')).toBe('تصدير طلبات');
    expect(formatAuditSentence({ user: { name: 'علي' }, action: 'orders_exported', details: { row_count: 40 } })).toBe('علي صدّر ملف طلبات (40 صفاً)');
  });

  it('renders server-redacted details as returned and still hides leaked secrets', () => {
    const d = detailsForDisplay({ details: { bank_account_number: '****1234', reviewer_account: { enabled: true, email: 'r@x.com' }, token: 'abc', code_hash: 'zzz' } });
    expect(d.bank_account_number).toBe('****1234');
    expect(d.reviewer_account).toEqual({ enabled: true, email: 'r@x.com' });
    expect(d.token).toBe('[مخفي]');
    expect(d.code_hash).toBe('[مخفي]');
    expect(detailsForDisplay({ details: { bank_account_number: '1234567890' } }).bank_account_number).toBe('*******890');
    expect(detailsForDisplay({ details: '{oops' })).toEqual({});
  });
});
