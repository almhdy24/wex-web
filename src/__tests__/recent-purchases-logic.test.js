import { describe, it, expect } from 'vitest';
import { readRecentPurchasesEnabled, enabledPayload, purchaseLabel, PRIVACY_NOTE } from '../features/recentPurchases/recentPurchasesLogic';
import { normalizeShopInfo } from '../utils/shopSettings';

describe('recent purchases switch and label', () => {
  it('reads recent_purchases_enabled first, ticker_enabled as the alias, missing as off', () => {
    expect(readRecentPurchasesEnabled({ recent_purchases_enabled: true, ticker_enabled: false })).toBe(true);
    expect(readRecentPurchasesEnabled({ recent_purchases_enabled: '0', ticker_enabled: '1' })).toBe(false);
    expect(readRecentPurchasesEnabled({ ticker_enabled: '1' })).toBe(true);
    expect(readRecentPurchasesEnabled({ ticker_enabled: 0 })).toBe(false);
    expect(readRecentPurchasesEnabled({})).toBe(false);
    expect(readRecentPurchasesEnabled(null)).toBe(false);
  });
  it('sends the canonical key', () => {
    expect(enabledPayload(true)).toEqual({ recent_purchases_enabled: true });
  });
  it('the shop info normaliser follows the new key and does not default to on when the API says off', () => {
    expect(normalizeShopInfo({ recent_purchases_enabled: false, ticker_enabled: false }).ticker_enabled).toBe(false);
    expect(normalizeShopInfo({ recent_purchases_enabled: false }).ticker_enabled).toBe(false);
    expect(normalizeShopInfo({ recent_purchases_enabled: true }).ticker_enabled).toBe(true);
    expect(normalizeShopInfo({ ticker_enabled: '0' }).ticker_enabled).toBe(false);
  });
  it('shows only the anonymised label', () => {
    expect(purchaseLabel({ label: 'عميل من الخرطوم' })).toBe('عميل من الخرطوم');
    expect(purchaseLabel({ label: 'عميل' })).toBe('عميل');
    expect(purchaseLabel({ label: 'أحمد محمد 0912345678' })).toBe('عميل');
    expect(purchaseLabel({})).toBe('عميل');
  });
  it('explains what customers see', () => {
    expect(PRIVACY_NOTE).toBe('تظهر للعملاء فقط طلبات مؤكدة وبدون أسماء');
  });
});
