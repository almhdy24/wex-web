import { describe, it, expect } from 'vitest';
import { EMPTY_FORM, mergeApiSettings, validateBank, validateOps, TEXT_KEYS } from '../features/settings/formDefaults';

describe('settings form never invents values (A36)', () => {
  it('starts with every text key empty and numbers unset', () => {
    TEXT_KEYS.forEach((k) => expect(EMPTY_FORM[k]).toBe(''));
    expect(EMPTY_FORM.lock_hours).toBe('');
    expect(JSON.stringify(EMPTY_FORM)).not.toMatch(/1234567|بنك الخرطوم|ويكس/);
  });
  it('omitted API keys never become values', () => {
    const f = mergeApiSettings(EMPTY_FORM, { shop_name: 'متجر' });
    expect(f.shop_name).toBe('متجر');
    expect(f.bank_name).toBe('');
    expect(f.bank_account_number).toBe('');
    expect(f.policy_inspection).toBe('');
    expect(f.lock_hours).toBe('');
    expect(mergeApiSettings(EMPTY_FORM, {}).bank_account_number).toBe('');
  });
  it('bank section is blocked when empty and passes when complete', () => {
    expect(Object.keys(validateBank(EMPTY_FORM))).toHaveLength(3);
    expect(validateBank({ bank_name: 'بنك', bank_account_name: 'س', bank_account_number: '1234 5678' })).toEqual({});
  });
  it('ops cannot be saved from unloaded numbers', () => {
    expect(Object.keys(validateOps(EMPTY_FORM))).toHaveLength(4);
    expect(validateOps({ lock_hours: 4, app_discount_percent: 0, price_rounding_step: 5000, low_stock_threshold: 2 })).toEqual({});
  });
});
