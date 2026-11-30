import { describe, it, expect } from 'vitest';
import { validateLimits, limitsPayload, LIMIT_RULES } from '../features/settings/settingsLogic';
import { EMPTY_FORM, mergeApiSettings } from '../features/settings/formDefaults';
import { fieldErrors } from '../api/errorMapper';
import { buildActionQueue, resolveSlaHours, visibleExchangeRate } from '../features/dashboard/dashboardLogic';

describe('settings limits (review_sla_hours 1-720, max_open_orders 1-50)', () => {
  it('accepts boundaries and rejects outside or non-integers', () => {
    expect(validateLimits({ review_sla_hours: 1, max_open_orders: 50 })).toEqual({});
    expect(validateLimits({ review_sla_hours: 720, max_open_orders: 1 })).toEqual({});
    const e = validateLimits({ review_sla_hours: 721, max_open_orders: 0 });
    expect(Object.keys(e)).toEqual(['review_sla_hours', 'max_open_orders']);
    expect(validateLimits({ review_sla_hours: '1.5' }).review_sla_hours).toMatch(/1 و720/);
    expect(validateLimits({ max_open_orders: '-3' }).max_open_orders).toMatch(/1 و50/);
    expect(LIMIT_RULES.max_open_orders.max).toBe(50);
  });

  it('skips limits that were never loaded and keeps them out of the payload', () => {
    expect(validateLimits(EMPTY_FORM)).toEqual({});
    expect(limitsPayload(EMPTY_FORM)).toEqual({});
    expect(limitsPayload({ review_sla_hours: '48', max_open_orders: 5 })).toEqual({ review_sla_hours: 48, max_open_orders: 5 });
  });

  it('loads limits from the API payload', () => {
    const f = mergeApiSettings(EMPTY_FORM, { review_sla_hours: '24', max_open_orders: 10 });
    expect(f.review_sla_hours).toBe(24);
    expect(f.max_open_orders).toBe(10);
  });

  it('maps server error.fields to inputs', () => {
    const err = { status: 422, fields: { review_sla_hours: ['must be between 1 and 720'] } };
    expect(Object.keys(fieldErrors(err))).toEqual(['review_sla_hours']);
  });
});

describe('dashboard adopts API 1.11/1.12', () => {
  it('uses review_sla_hours from settings, then the payload, then 72', () => {
    expect(resolveSlaHours({ review_sla_hours: '24' }, {})).toBe(24);
    expect(resolveSlaHours(null, { review_sla_hours: 36 })).toBe(36);
    expect(resolveSlaHours({ review_sla_hours: 9999 }, null)).toBe(72);
    expect(buildActionQueue({ dash: {}, settings: { review_sla_hours: 12 } }).slaHours).toBe(12);
  });

  it('server counts drive the lock and sla tiles and the alerts tile links to /admin/alerts', () => {
    const q = buildActionQueue({ dash: {}, counts: { lockSoon: 3, overSla: 2, alerts: 4 }, settings: { review_sla_hours: 12 } });
    const by = Object.fromEntries(q.urgent.map((t) => [t.id, t]));
    expect(by.lock.count).toBe(3);
    expect(by.sla.count).toBe(2);
    expect(by.sla.hint).toContain('12');
    expect(by.alerts).toMatchObject({ count: 4, to: '/admin/alerts' });
    expect(buildActionQueue({ dash: {}, counts: { lockSoon: null, overSla: 0, alerts: null } }).urgent.find((t) => t.id === 'lock').count).toBeNull();
  });

  it('a missing exchange_rate means not allowed, whatever the role', () => {
    expect(visibleExchangeRate('staff', { exchange_rate: { rate_sdg: 3000 } })).toBeNull();
    expect(visibleExchangeRate('admin', {})).toBeNull();
    expect(visibleExchangeRate('admin', { exchange_rate: null })).toBeNull();
    expect(visibleExchangeRate('admin', { exchange_rate: { rate_sdg: 3000 } })).toEqual({ rate_sdg: 3000 });
  });
});
