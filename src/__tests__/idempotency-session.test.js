import { describe, it, expect } from 'vitest';
import { createIdempotencySession, cartSignature } from '../utils/idempotency';

const counter = () => { let n = 0; return () => `key${++n}abcdefgh`; };

describe('idempotency key lifecycle', () => {
  it('reuses the key for the same payload (retry, double tap)', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ a: 1 }, 'c1');
    const b = s.begin({ a: 1 }, 'c1');
    expect(b.key).toBe(a.key);
  });
  it('new key when payload changes', () => {
    const s = createIdempotencySession(counter());
    expect(s.begin({ a: 1 }, 'c1').key).not.toBe(s.begin({ a: 2 }, 'c1').key);
  });
  it('IDEMPOTENCY_KEY_REUSED blocks until the cart changes', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ a: 1 }, 'c1');
    expect(s.reportError({ code: 'IDEMPOTENCY_KEY_REUSED' }, 'c1')).toBe(true);
    expect(s.begin({ a: 1 }, 'c1')).toMatchObject({ blocked: true, key: null });
    expect(s.begin({ a: 2 }, 'c1').blocked).toBe(true);
    const c = s.begin({ a: 3 }, 'c2');
    expect(c.blocked).toBe(false);
    expect(c.key).not.toBe(a.key);
  });
  it('other errors keep the key; success resets', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ a: 1 }, 'c1');
    expect(s.reportError({ code: 'SERVER_ERROR' }, 'c1')).toBe(false);
    expect(s.begin({ a: 1 }, 'c1').key).toBe(a.key);
    s.reportSuccess();
    expect(s.begin({ a: 1 }, 'c1').key).not.toBe(a.key);
  });
  it('cart signature ignores order', () => {
    expect(cartSignature([{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }])).toBe(cartSignature([{ id: 2, quantity: 1 }, { id: 1, quantity: 2 }]));
  });
});
