import { describe, it, expect } from 'vitest';
import {
  getOrderActions, validateActionInput, statusPayload, buildOrderTimeline, whatsappTemplates, whatsappHref,
  validateLockHours, isProofReviewable, splitSearch, dateRangeFor, inRange, matchesName,
} from '../features/orders/orderLogic';
import { ALLOWED_TRANSITIONS } from '../utils/orderState';

const base = (o) => ({ order_number: 'WEX-1', delivery_type: 'pickup', proofs: [], timeline: [], ...o });

describe('order action availability follows the state machine', () => {
  it('payment_review with a pending proof: approve / reject / cancel, never a bare confirm', () => {
    const a = getOrderActions(base({ status: 'payment_review', proofs: [{ id: 7, status: 'pending' }] }));
    expect(a.primary).toMatchObject({ kind: 'review', decision: 'approve', proofId: 7 });
    expect(a.secondary.map((x) => x.id)).toEqual(['review:reject']);
    expect(a.secondary[0].needs).toContain('reason');
    expect(a.danger.to).toBe('cancelled');
    expect([a.primary, ...a.secondary, a.danger].some((x) => x.kind === 'status' && x.to === 'confirmed')).toBe(false);
  });
  it('payment_review without a proof only offers the orphan reset and cancel', () => {
    const a = getOrderActions(base({ status: 'payment_review' }));
    expect(a.primary.kind).toBe('orphan');
    expect(a.danger.to).toBe('cancelled');
  });
  it('pending_payment: extend lock and cancel only', () => {
    const a = getOrderActions(base({ status: 'pending_payment' }));
    expect(a.primary).toBeNull();
    expect(a.secondary.map((x) => x.kind)).toEqual(['lock']);
    expect(a.danger.to).toBe('cancelled');
  });
  it('confirmed: pickup -> ready, delivery -> out for delivery with courier', () => {
    expect(getOrderActions(base({ status: 'confirmed' })).primary.to).toBe('ready_for_pickup');
    const d = getOrderActions(base({ status: 'confirmed', delivery_type: 'delivery' }));
    expect(d.primary.to).toBe('out_for_delivery');
    expect(d.primary.needs).toContain('courier');
    expect(d.secondary.some((x) => x.to === 'completed')).toBe(true);
  });
  it('fulfilment states complete or cancel; terminal states offer nothing', () => {
    expect(getOrderActions(base({ status: 'ready_for_pickup' })).primary.to).toBe('completed');
    expect(getOrderActions(base({ status: 'out_for_delivery', delivery_type: 'delivery' })).primary.to).toBe('completed');
    ['completed', 'cancelled', 'expired'].forEach((s) => {
      const a = getOrderActions(base({ status: s }));
      expect(a).toEqual({ primary: null, secondary: [], danger: null });
    });
  });
  it('every offered status target is a legal transition', () => {
    ['pending_payment', 'payment_review', 'confirmed', 'ready_for_pickup', 'out_for_delivery'].forEach((s) => {
      ['pickup', 'delivery'].forEach((dt) => {
        const a = getOrderActions(base({ status: s, delivery_type: dt, proofs: [{ id: 1, status: 'pending' }] }));
        [a.primary, ...a.secondary, a.danger].filter((x) => x?.kind === 'status').forEach((x) => {
          expect(ALLOWED_TRANSITIONS[s]).toContain(x.to);
        });
      });
    });
  });
});

describe('action input', () => {
  it('requires reason, courier and valid hours', () => {
    expect(validateActionInput({ needs: ['reason'] }, { reason: '  ' }).reason).toBeTruthy();
    expect(validateActionInput({ needs: ['courier'] }, {}).courierName).toBeTruthy();
    expect(validateActionInput({ needs: ['hours'] }, { hours: 73 }).hours).toBeTruthy();
    expect(validateActionInput({ needs: ['hours'] }, { hours: 4 })).toEqual({});
    expect(validateLockHours('1.5')).toBeTruthy();
  });
  it('builds a trimmed status payload', () => {
    expect(statusPayload({ to: 'cancelled' }, { reason: ' بطلب العميل ' })).toEqual({ status: 'cancelled', note: 'بطلب العميل' });
    expect(statusPayload({ to: 'out_for_delivery' }, { courierName: 'علي', courierPhone: ' ' })).toEqual({ status: 'out_for_delivery', courier_name: 'علي' });
  });
});

describe('honest timeline', () => {
  const states = (o) => buildOrderTimeline(o).map((s) => `${s.key}:${s.state}`);
  it('marks done/current/upcoming along the pickup path', () => {
    expect(states(base({ status: 'confirmed' }))).toEqual([
      'pending_payment:done', 'payment_review:done', 'confirmed:current', 'ready_for_pickup:upcoming', 'completed:upcoming',
    ]);
  });
  it('uses the delivery path for delivery orders', () => {
    expect(states(base({ status: 'out_for_delivery', delivery_type: 'delivery' }))).toContain('out_for_delivery:current');
  });
  it('shows a rejected receipt while the customer must upload again', () => {
    const s = states(base({ status: 'pending_payment', proofs: [{ id: 1, status: 'rejected' }] }));
    expect(s[1]).toBe('payment_review:rejected');
    expect(s[0]).toBe('pending_payment:current');
  });
  it('an expired unpaid order stops at creation and shows the expiry', () => {
    const s = states(base({ status: 'expired', timeline: [{ from_status: null, to_status: 'pending_payment' }, { from_status: 'pending_payment', to_status: 'expired' }] }));
    expect(s).toEqual(['pending_payment:done', 'expired:expired']);
  });
  it('a cancelled confirmed order keeps the steps it reached', () => {
    const s = states(base({ status: 'cancelled', cancelled_reason: 'x', timeline: [{ to_status: 'payment_review' }, { to_status: 'confirmed' }, { from_status: 'confirmed', to_status: 'cancelled' }] }));
    expect(s).toEqual(['pending_payment:done', 'payment_review:done', 'confirmed:done', 'cancelled:cancelled']);
  });
  it('completed is all done', () => {
    expect(states(base({ status: 'completed' })).every((x) => x.endsWith(':done'))).toBe(true);
  });
});

describe('whatsapp', () => {
  it('prefills Arabic templates with no emoji and builds a wa.me link with international digits', () => {
    const o = base({ status: 'ready_for_pickup', customer_name: 'سارة', customer_phone: '0912345678' });
    const t = whatsappTemplates(o, { shopName: 'ويكس' });
    expect(t.map((x) => x.id)).toEqual(['hello', 'ready']);
    t.forEach((x) => expect(x.text).not.toMatch(/\p{Extended_Pictographic}/u));
    expect(whatsappHref(o, t[1].text)).toMatch(/^https:\/\/wa\.me\/249912345678\?text=/);
  });
  it('no phone, no link', () => {
    expect(whatsappHref(base({ status: 'confirmed' }), 'x')).toBeNull();
  });
});

describe('list helpers', () => {
  it('routes digits to the server and words to the page filter', () => {
    expect(splitSearch('0912')).toEqual({ server: '0912', name: '' });
    expect(splitSearch('WEX-20')).toEqual({ server: 'WEX-20', name: '' });
    expect(splitSearch('سارة')).toEqual({ server: '', name: 'سارة' });
    expect(matchesName({ customer_name: 'سارة أحمد' }, 'أحمد')).toBe(true);
  });
  it('date presets use the Khartoum day', () => {
    const now = new Date('2026-11-30T23:00:00Z').getTime(); // 01:00 on 1 Dec in Khartoum
    const r = dateRangeFor('today', now);
    expect(inRange({ created_at: '2026-11-30T22:30:00Z' }, r)).toBe(true);
    expect(inRange({ created_at: '2026-11-30T21:30:00Z' }, r)).toBe(false);
    expect(dateRangeFor('', now)).toBeNull();
  });
});

describe('receipt decisions (A02)', () => {
  it('only a pending proof on a payment_review order is reviewable', () => {
    expect(isProofReviewable({ status: 'payment_review' }, { status: 'pending' })).toBe(true);
    expect(isProofReviewable({ status: 'payment_review' }, { status: 'approved' })).toBe(false);
    expect(isProofReviewable({ status: 'confirmed' }, { status: 'pending' })).toBe(false);
    expect(isProofReviewable({ status: 'payment_review' }, null)).toBe(false);
  });
  it('a rejected proof of a cancelled/expired/completed order offers no review action', () => {
    ['cancelled', 'expired', 'completed'].forEach((st) => {
      const a = getOrderActions({ order_number: 'X', status: st, delivery_type: 'pickup', proofs: [{ id: 1, status: 'pending' }] });
      expect(a.primary).toBeNull();
    });
  });
});
