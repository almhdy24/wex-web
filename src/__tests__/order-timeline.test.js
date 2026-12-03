import { describe, it, expect } from 'vitest';
import { buildOrderTimeline } from '../utils/orderTimeline';

const states = (o) => buildOrderTimeline(o).map((s) => `${s.key}:${s.state}`);

describe('order timeline from the state machine', () => {
  it('pending_payment: transfer is current, rest upcoming', () => {
    expect(states({ status: 'pending_payment' })).toEqual([
      'created:done', 'transfer:current', 'review:upcoming', 'confirmed:upcoming', 'ready_for_pickup:upcoming', 'completed:upcoming',
    ]);
  });
  it('rejected proof returns to pending_payment: transfer rejected with the note', () => {
    const t = buildOrderTimeline({ status: 'pending_payment', proofs: [{ status: 'rejected', review_note: 'الصورة غير واضحة' }] });
    expect(t[1]).toMatchObject({ state: 'rejected', note: 'الصورة غير واضحة' });
  });
  it('payment_review, confirmed, delivery fulfilment, completed', () => {
    expect(states({ status: 'payment_review' }).slice(1, 3)).toEqual(['transfer:done', 'review:current']);
    expect(states({ status: 'confirmed', delivery_type: 'delivery' }).slice(2, 5)).toEqual(['review:done', 'confirmed:current', 'out_for_delivery:upcoming']);
    expect(states({ status: 'completed' }).every((s) => s.endsWith(':done'))).toBe(true);
    expect(states({ status: 'out_for_delivery', delivery_type: 'delivery' })[4]).toBe('out_for_delivery:current');
  });
  it('expired keeps only what happened, then a terminal step', () => {
    const t = states({ status: 'expired', timeline: [{ from_status: 'pending_payment', to_status: 'expired' }] });
    expect(t).toEqual(['created:done', 'expired:expired']);
  });
  it('cancelled after confirmation keeps earlier steps done', () => {
    const t = states({ status: 'cancelled', timeline: [{ from_status: 'confirmed', to_status: 'cancelled' }] });
    expect(t).toEqual(['created:done', 'transfer:done', 'review:done', 'cancelled:cancelled']);
  });
  it('empty for no order', () => {
    expect(buildOrderTimeline(null)).toEqual([]);
  });
});

import { ApiError } from '../api/client';
import { uploadErrorMessage, isOrderNotFound, shouldRefreshOnFocus } from '../utils/orderErrors';

describe('order upload and refresh rules', () => {
  it('maps receipt upload failures to specific messages', () => {
    expect(uploadErrorMessage(new ApiError('', 413))).toMatch(/أكبر/);
    expect(uploadErrorMessage(new ApiError('', 422))).toMatch(/JPG/);
    expect(uploadErrorMessage(new ApiError('', 409))).toMatch(/مهلة/);
    expect(uploadErrorMessage(new ApiError('', 429))).toMatch(/كثيرة/);
    expect(uploadErrorMessage(new ApiError('', 0))).toMatch(/الصورة محفوظة/);
  });
  it('another customer\'s order (403) and a missing one (404) are both "not found"', () => {
    expect(isOrderNotFound(new ApiError('', 403))).toBe(true);
    expect(isOrderNotFound(new ApiError('', 404))).toBe(true);
    expect(isOrderNotFound(new ApiError('', 500))).toBe(false);
  });
  it('focus refresh is throttled to once a minute', () => {
    expect(shouldRefreshOnFocus(1000, 30000)).toBe(false);
    expect(shouldRefreshOnFocus(1000, 61000)).toBe(true);
  });
});
