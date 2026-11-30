import { describe, it, expect } from 'vitest';
import {
  buildEmailPatch, undoEmailPatch, applyEmailPatch, testEmailError, toggleToastText, TEMPLATE_KEYS, TEMPLATE_GROUPS,
} from '../features/email/emailLogic';

const cur = { enabled: true, templates: { payment_approved: true, order_created: false } };

describe('email settings payload', () => {
  it('sends only what changed', () => {
    expect(buildEmailPatch(cur, { enabled: true })).toEqual({});
    expect(buildEmailPatch(cur, { enabled: false })).toEqual({ email_enabled: false });
    expect(buildEmailPatch(cur, { templates: { order_created: true, payment_approved: true } })).toEqual({ email_templates_enabled: { order_created: true } });
  });
  it('drops unknown or non-boolean template keys', () => {
    expect(buildEmailPatch(cur, { templates: { otp: false, bogus: true, order_created: 'yes' } })).toEqual({});
  });
  it('builds an undo that restores the previous values', () => {
    const patch = buildEmailPatch(cur, { enabled: false, templates: { order_created: true } });
    expect(undoEmailPatch(cur, patch)).toEqual({ enabled: true, templates: { order_created: false } });
    const next = applyEmailPatch(cur, patch);
    expect(next).toEqual({ enabled: false, templates: { payment_approved: true, order_created: true } });
    expect(buildEmailPatch(next, undoEmailPatch(cur, patch))).toEqual({ email_enabled: true, email_templates_enabled: { order_created: false } });
  });
  it('never lists the always-on code mails and groups all toggles', () => {
    expect(TEMPLATE_KEYS).not.toContain('otp');
    expect(TEMPLATE_KEYS).not.toContain('account_deletion_otp');
    expect(TEMPLATE_GROUPS.map((g) => g.id)).toEqual(['orders', 'account', 'admin']);
    expect(new Set(TEMPLATE_KEYS).size).toBe(TEMPLATE_KEYS.length);
  });
  it('words the undo toast', () => {
    expect(toggleToastText({ email_enabled: false })).toMatch(/إيقاف/);
    expect(toggleToastText({ email_templates_enabled: { order_created: true } })).toMatch(/تأكيد إنشاء الطلب/);
  });
});

describe('test mail errors', () => {
  it('explains the 3 per hour limit with the wait', () => {
    expect(testEmailError({ status: 429, retryAfter: 1500 })).toMatch(/3 رسائل.*25 دقيقة/);
    expect(testEmailError({ status: 429 })).toMatch(/الساعة القادمة/);
  });
  it('shows the real quota text and leaves others to the shared toast', () => {
    expect(testEmailError({ status: 422, fields: { quota: ['بلغت الحد اليومي'] } })).toBe('بلغت الحد اليومي');
    expect(testEmailError({ status: 502, message: 'x' })).toBeNull();
  });
});
