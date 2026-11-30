import { describe, it, expect } from 'vitest';
import { loadDraft, saveDraft, clearDraft, sanitizeDraft, emptyDraft, CHECKOUT_DRAFT_KEY } from '../utils/checkoutDraft';
import { validateContact, validateDelivery, maxReachableStep } from '../utils/checkoutValidation';
import { clearPersonalData, wipeAllBrowserData } from '../utils/privacy';

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    has: (k) => m.has(k),
  };
}

describe('checkout draft', () => {
  it('round-trips what the customer typed', () => {
    const s = memoryStorage();
    const d = { ...emptyDraft(), step: 2, orderType: 'delivery', zoneId: '3', address: 'الحي الأول', phone: '0912345678', notes: 'ملاحظة' };
    expect(saveDraft(d, s)).toBe(true);
    expect(loadDraft(s)).toEqual(d);
  });
  it('survives unavailable or corrupt storage', () => {
    const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
    expect(loadDraft(broken)).toEqual(emptyDraft());
    expect(saveDraft(emptyDraft(), broken)).toBe(false);
    expect(() => clearDraft(broken)).not.toThrow();
    expect(loadDraft(memoryStorage({ [CHECKOUT_DRAFT_KEY]: '{bad' }))).toEqual(emptyDraft());
  });
  it('sanitises hostile values and caps notes at 500', () => {
    const d = sanitizeDraft({ step: 9, orderType: 'x', notes: 'ا'.repeat(900), zoneId: 4, address: { a: 1 } });
    expect(d.step).toBe(1);
    expect(d.orderType).toBe('pickup');
    expect(d.notes).toHaveLength(500);
    expect(d.zoneId).toBe('4');
    expect(d.address).toBe('');
  });
  it('clear removes it', () => {
    const s = memoryStorage();
    saveDraft(emptyDraft(), s);
    clearDraft(s);
    expect(s.has(CHECKOUT_DRAFT_KEY)).toBe(false);
  });
  it('validation gates the reachable step', () => {
    expect(maxReachableStep(emptyDraft())).toBe(1);
    expect(maxReachableStep({ ...emptyDraft(), phone: '0912345678' })).toBe(3);
    expect(maxReachableStep({ ...emptyDraft(), phone: '0912345678', orderType: 'delivery' })).toBe(2);
    expect(validateContact({ phone: '123', notes: '' }).contact_phone).toBeTruthy();
    expect(validateContact({ phone: '0912345678', notes: 'x'.repeat(501) }).customer_notes).toBeTruthy();
    expect(Object.keys(validateDelivery({ orderType: 'delivery', zoneId: '', address: '' }))).toEqual(['shipping_zone_id', 'delivery_address']);
  });
  it('sign-out clears personal keys but keeps the cart; deletion wipes everything', () => {
    const l = memoryStorage({ wex_saved_contact_phone: '09', wex_user: '{}', wex_cart_items: '[]' });
    const s = memoryStorage({ [CHECKOUT_DRAFT_KEY]: '{}' });
    clearPersonalData(l, s);
    expect(l.has('wex_saved_contact_phone')).toBe(false);
    expect(s.has(CHECKOUT_DRAFT_KEY)).toBe(false);
    expect(l.has('wex_cart_items')).toBe(true);
    wipeAllBrowserData(l, s);
    expect(l.has('wex_cart_items')).toBe(false);
  });
});
