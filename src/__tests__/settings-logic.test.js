import { describe, it, expect } from 'vitest';
import {
  parseHours, validateHours, hoursPayload, validateRetention, retentionPayload,
  generateReviewerCode, validateReviewer, reviewerPayload,
} from '../features/settings/settingsLogic';

describe('store hours', () => {
  it('round-trips API JSON and keeps untouched days out', () => {
    const rows = parseHours('{"1":{"open":"09:00","close":"21:00"},"5":null}');
    expect(rows['1']).toMatchObject({ closed: false, open: '09:00', close: '21:00' });
    expect(rows['5'].closed).toBe(true);
    expect(rows['2'].unset).toBe(true);
    expect(hoursPayload(rows)).toEqual({ 1: { open: '09:00', close: '21:00' }, 5: null });
  });
  it('empty or broken input is all unset', () => {
    expect(hoursPayload(parseHours(''))).toEqual({});
    expect(hoursPayload(parseHours('not json'))).toEqual({});
  });
  it('validates time order and format', () => {
    const rows = parseHours({ 1: { open: '10:00', close: '09:00' }, 2: { open: '9:00', close: '21:00' } });
    const e = validateHours(rows);
    expect(e['1']).toBeTruthy();
    expect(e['2']).toBeTruthy();
  });
});

describe('retention', () => {
  it('enforces the API ranges', () => {
    expect(validateRetention({ order_retention_days: 365, account_deletion_grace_days: 14 })).toEqual({});
    expect(validateRetention({ order_retention_days: 29, account_deletion_grace_days: 14 }).order_retention_days).toBeTruthy();
    expect(validateRetention({ order_retention_days: 3651, account_deletion_grace_days: 14 }).order_retention_days).toBeTruthy();
    expect(validateRetention({ order_retention_days: 365, account_deletion_grace_days: 0 }).account_deletion_grace_days).toBeTruthy();
    expect(validateRetention({ order_retention_days: '12.5', account_deletion_grace_days: 14 }).order_retention_days).toBeTruthy();
    expect(retentionPayload({ order_retention_days: '365', account_deletion_grace_days: '14' })).toEqual({ order_retention_days: 365, account_deletion_grace_days: 14 });
  });
});

describe('reviewer account', () => {
  const fake = { getRandomValues: (a) => { a.forEach((_, i) => { a[i] = i * 7 + 3; }); return a; } };
  it('generates a valid code that the server regex accepts', () => {
    const c = generateReviewerCode(fake);
    expect(c).toHaveLength(16);
    expect(validateReviewer({ enabled: true, email: 'r@x.com', code: c })).toEqual({});
  });
  it('enabling needs email and a code (new or already set)', () => {
    expect(validateReviewer({ enabled: true, email: '', code: '' }).email).toBeTruthy();
    expect(validateReviewer({ enabled: true, email: 'r@x.com', code: '' }).code).toBeTruthy();
    expect(validateReviewer({ enabled: true, email: 'r@x.com', code: '' }, { codeSet: true })).toEqual({});
    expect(validateReviewer({ enabled: false, email: '', code: '' })).toEqual({});
    expect(validateReviewer({ enabled: false, email: 'bad', code: 'short' })).toMatchObject({ email: expect.any(String), code: expect.any(String) });
  });
  it('sends the code only when new', () => {
    expect(reviewerPayload({ enabled: true, email: ' R@X.com ', code: '' })).toEqual({ reviewer_account: { enabled: true, email: 'r@x.com' } });
    expect(reviewerPayload({ enabled: true, email: 'r@x.com', code: 'abcdefghij12' }).reviewer_account.code).toBe('abcdefghij12');
  });
});
