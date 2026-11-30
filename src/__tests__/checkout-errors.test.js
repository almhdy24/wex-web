import { describe, it, expect } from 'vitest';
import { ApiError } from '../api/client';
import { couponErrorMessage, classifyCheckoutError, firstErrorField, maintenanceState } from '../utils/checkoutErrors';

const err = (msg, status, meta = {}) => new ApiError(msg, status, null, null, meta);

describe('coupon and checkout error mapping', () => {
  it('reads error.fields.coupon_code', () => {
    const e = err('x', 422, { code: 'VALIDATION_FAILED', fields: { coupon_code: ['انتهت صلاحية رمز الخصم.'] } });
    expect(couponErrorMessage(e)).toBe('انتهت صلاحية رمز الخصم.');
  });
  it('falls back to generic copy, never a wrong "invalid code"', () => {
    expect(couponErrorMessage(err('', 0))).toMatch(/الاتصال/);
  });
  it('classifies the blocking states', () => {
    expect(classifyCheckoutError(err('', 409, { code: 'IDEMPOTENCY_KEY_REUSED' })).kind).toBe('idempotency');
    expect(classifyCheckoutError(err('متوقف', 422, { code: 'VALIDATION_FAILED', fields: { orders: 'متوقف' } })).kind).toBe('orders_disabled');
    expect(classifyCheckoutError(err('لديك عدد كبير من الطلبات غير المكتملة.', 409, { code: 'CONFLICT' })).kind).toBe('open_orders_limit');
    expect(classifyCheckoutError(err('', 503)).kind).toBe('maintenance');
    expect(classifyCheckoutError(err('', 500, { code: 'SERVER_ERROR', requestId: 'r1' })).requestId).toBe('r1');
    expect(classifyCheckoutError(err('', 0)).kind).toBe('network');
  });
  it('focuses the first field in form order', () => {
    expect(firstErrorField({ delivery_address: 'a', contact_phone: 'b' }).id).toBe('checkout-phone-input');
    expect(firstErrorField({})).toBeNull();
  });
  it('maintenance from app-config', () => {
    expect(maintenanceState({ maintenance: { enabled: true, message_ar: 'صيانة' } })).toEqual({ enabled: true, message: 'صيانة' });
    expect(maintenanceState(null).enabled).toBe(false);
  });
});
