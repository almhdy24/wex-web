import { describe, it, expect } from 'vitest';
import { couponPayload, validateCoupon, couponToForm, couponStatus, normalizeCode, describeValue, EMPTY_COUPON } from '../features/coupons/couponLogic';

const form = (o = {}) => ({ ...EMPTY_COUPON, code: ' eid-25 ', type: 'percent', value: '10', ...o });

describe('coupon payload', () => {
  it('converts Khartoum local times to UTC ISO', () => {
    const p = couponPayload(form({ starts_local: '2026-12-01T09:00', ends_local: '2026-12-31T23:30' }));
    expect(p.starts_at).toBe('2026-12-01T07:00:00.000Z');
    expect(p.ends_at).toBe('2026-12-31T21:30:00.000Z');
  });
  it('a date just after Khartoum midnight lands on the previous UTC day', () => {
    expect(couponPayload(form({ starts_local: '2026-12-01T00:30' })).starts_at).toBe('2026-11-30T22:30:00.000Z');
  });
  it('normalises code, Arabic digits and empty optionals', () => {
    const p = couponPayload(form({ code: 'eid 25', value: '١٥', min_total: '', max_uses: '', per_user_limit: '١' }));
    expect(p).toMatchObject({ code: 'EID25', value: 15, min_total: 0, max_uses: null, per_user_limit: 1, starts_at: null, ends_at: null, active: true, type: 'percent' });
  });
  it('omits an unchanged code on edit (locked after redemptions)', () => {
    expect(couponPayload(form({ code: 'eid-25' }), { code: 'EID-25' }).code).toBeUndefined();
    expect(couponPayload(form({ code: 'NEW-1' }), { code: 'EID-25' }).code).toBe('NEW-1');
  });
  it('round-trips an API coupon through the form', () => {
    const c = { code: 'A1B', type: 'fixed', value: 5000, min_total: 20000, max_uses: 10, per_user_limit: 1, starts_at: '2026-12-01T07:00:00Z', ends_at: null, active: false, used_count: 0 };
    const f = couponToForm(c);
    expect(f.starts_local).toBe('2026-12-01T09:00');
    expect(couponPayload(f, c)).toMatchObject({ type: 'fixed', value: 5000, min_total: 20000, max_uses: 10, starts_at: '2026-12-01T07:00:00.000Z', ends_at: null, active: false });
  });
});

describe('coupon validation mirrors the API', () => {
  it('accepts a good coupon', () => expect(validateCoupon(form())).toEqual({}));
  it('rejects bad code, percent above 90, zero value and reversed window', () => {
    expect(validateCoupon(form({ code: 'ab' })).code).toBeTruthy();
    expect(validateCoupon(form({ code: 'عربي12' })).code).toBeTruthy();
    expect(validateCoupon(form({ value: '91' })).value).toBeTruthy();
    expect(validateCoupon(form({ type: 'fixed', value: '91' })).value).toBeUndefined();
    expect(validateCoupon(form({ value: '0' })).value).toBeTruthy();
    expect(validateCoupon(form({ starts_local: '2026-12-02T10:00', ends_local: '2026-12-01T10:00' })).ends_local).toBeTruthy();
    expect(validateCoupon(form({ max_uses: '0' })).max_uses).toBeTruthy();
    expect(validateCoupon(form({ min_total: 'abc' })).min_total).toBeTruthy();
  });
});

describe('coupon display', () => {
  const now = new Date('2026-12-10T00:00:00Z').getTime();
  it('status', () => {
    expect(couponStatus({ active: false }, now)).toBe('متوقف');
    expect(couponStatus({ active: true, max_uses: 5, used_count: 5 }, now)).toBe('مستنفد');
    expect(couponStatus({ active: true, ends_at: '2026-12-01T00:00:00Z' }, now)).toBe('منتهي');
    expect(couponStatus({ active: true, starts_at: '2026-12-20T00:00:00Z' }, now)).toBe('مجدول');
    expect(couponStatus({ active: true }, now)).toBe('نشط');
  });
  it('value text and code normaliser', () => {
    expect(describeValue({ type: 'percent', value: 10 })).toBe('10%');
    expect(describeValue({ type: 'fixed', value: 25000 })).toBe('25,000 ج.س');
    expect(normalizeCode(' a b-c ')).toBe('AB-C');
  });
});
