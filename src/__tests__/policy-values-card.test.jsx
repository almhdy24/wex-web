/**
 * @vitest-environment jsdom
 *
 * Admin settings: the 'بيانات السياسات' card (13 policy_values, ar + optional en, inline validation,
 * grace/retention days are the real deletion settings).
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import PolicyValuesCard from '../pages/admin/policyValues/PolicyValuesCard';
import {
  POLICY_FIELDS, policyPayload, formFromValues, validatePolicyValues, splitPolicyError, withSyncedDays,
} from '../pages/admin/policyValues/policyValuesLogic';

const SETTINGS = {
  policy_values: {
    legal_entity: { ar: 'ويكس للتقنية', en: 'Wex Technology' }, contact_email: 'info@wex.test', effective_date: '2026-11-30',
    grace_days: '14', retention_days: '365', hosting_country: 'السودان', return_window: 'لا إرجاع بعد الاستلام.',
    refund_method: 'بالتحويل.', delivery_time: '', failed_delivery: '', governing_law: '', liability: '', suspension_terms: '',
  },
};

let patches = [];
let patchResponse;
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());
beforeEach(() => {
  patches = [];
  patchResponse = () => HttpResponse.json({ success: true, data: {} });
  server.use(http.patch('*/api/v1/admin/settings', async (ctx) => { patches.push(await ctx.request.clone().json()); return patchResponse(ctx); }));
});

const mount = (onSaved = () => {}, role = 'admin') => render(
  <AuthContext.Provider value={{ user: { id: 1, role }, isAuthenticated: true }}>
    <ToastProvider><PolicyValuesCard settings={SETTINGS} onSaved={onSaved} /></ToastProvider>
  </AuthContext.Provider>,
);
const save = () => screen.getByRole('button', { name: 'حفظ' });

describe('policyValuesLogic', () => {
  it('has the 13 policy keys, Arabic labels and helper text', () => {
    expect(POLICY_FIELDS.map((f) => f.key)).toEqual(['legal_entity', 'contact_email', 'effective_date', 'grace_days', 'retention_days', 'hosting_country', 'return_window', 'refund_method', 'delivery_time', 'failed_delivery', 'governing_law', 'liability', 'suspension_terms']);
    expect(POLICY_FIELDS.every((f) => /[؀-ۿ]/.test(f.label) && f.help.length > 10)).toBe(true);
  });
  it('sends a plain string without English text and {ar,en} with it; only changed keys', () => {
    const orig = formFromValues(SETTINGS.policy_values);
    const form = { ...orig, hosting_country: { ar: 'السودان', en: 'Sudan' }, liability: { ar: 'نص', en: '' }, legal_entity: orig.legal_entity };
    expect(policyPayload(form, orig)).toEqual({ hosting_country: { ar: 'السودان', en: 'Sudan' }, liability: 'نص' });
  });
  it('validates days, date, email and double braces', () => {
    const f = formFromValues(SETTINGS.policy_values);
    expect(validatePolicyValues({ ...f, grace_days: { ar: '91', en: '' } }).grace_days).toBeTruthy();
    expect(validatePolicyValues({ ...f, retention_days: { ar: '29', en: '' } }).retention_days).toBeTruthy();
    expect(validatePolicyValues({ ...f, contact_email: { ar: 'x', en: '' } }).contact_email).toBeTruthy();
    expect(validatePolicyValues({ ...f, liability: { ar: 'a {{x}}', en: '' } }).liability).toBeTruthy();
    expect(validatePolicyValues({ ...f, liability: { ar: '', en: 'a {{x}}' } })['liability.en']).toBeTruthy();
    expect(validatePolicyValues(f)).toEqual({});
  });
  it('maps the API message prefix to a field', () => {
    expect(splitPolicyError('liability: لا يوجد')).toEqual({ key: 'liability', message: 'لا يوجد' });
    expect(splitPolicyError('عام').key).toBeNull();
  });
  it('the deletion settings and the policy values stay in step', () => {
    const next = withSyncedDays({ policy_values: { grace_days: '14', retention_days: '365' } }, { account_deletion_grace_days: 30, order_retention_days: 400 });
    expect(next.policy_values).toMatchObject({ grace_days: '30', retention_days: '400' });
  });
});

describe('PolicyValuesCard for staff', () => {
  it('is read-only: one note, every field disabled, no save control', () => {
    mount(() => {}, 'staff');
    expect(screen.getAllByText('التعديل متاح للمدير فقط')).toHaveLength(1);
    const fields = document.querySelectorAll('#settings-policy-values input, #settings-policy-values textarea');
    expect(fields.length).toBeGreaterThan(10);
    fields.forEach((f) => expect(f.disabled).toBe(true));
    expect(screen.queryByRole('button', { name: 'حفظ' })).toBeNull();
    expect(document.querySelector('#settings-policy-values button')).toBeNull();
  });
  it('admin sees no note and enabled fields', () => {
    mount();
    expect(screen.queryByText('التعديل متاح للمدير فقط')).toBeNull();
    expect(document.querySelector('#pv-contact_email').disabled).toBe(false);
  });
});

describe('PolicyValuesCard', () => {
  it('shows the 13 values with ar inputs, English inputs only where {ar,en} is supported, and the note on real deletion settings', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'بيانات السياسات' })).toBeTruthy();
    POLICY_FIELDS.forEach((f) => expect(screen.getByLabelText(f.label, { exact: true })).toBeTruthy());
    expect(screen.getAllByLabelText(/بالإنجليزية \(اختياري\)/)).toHaveLength(POLICY_FIELDS.filter((f) => f.bilingual).length);
    expect(screen.queryByLabelText(/بريد التواصل، بالإنجليزية/)).toBeNull();
    expect(screen.getByText(/الإعدادان الفعليان/)).toBeTruthy();
    expect(screen.getByLabelText('الجهة المسؤولة').value).toBe('ويكس للتقنية');
    expect(screen.getByLabelText('الجهة المسؤولة، بالإنجليزية (اختياري)').value).toBe('Wex Technology');
    expect(screen.getByLabelText('مهلة حذف الحساب بالأيام').value).toBe('14');
  });

  it('save is disabled until something changes, then sends only the changed key', async () => {
    const onSaved = vi.fn();
    mount(onSaved);
    expect(save().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('بلد الاستضافة، بالإنجليزية (اختياري)'), { target: { value: 'Sudan' } });
    expect(save().disabled).toBe(false);
    fireEvent.click(save());
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({ policy_values: { hosting_country: { ar: 'السودان', en: 'Sudan' } } });
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it('days changes also report the real deletion settings', async () => {
    const onSaved = vi.fn();
    mount(onSaved);
    fireEvent.change(screen.getByLabelText('مهلة حذف الحساب بالأيام'), { target: { value: '30' } });
    fireEvent.click(save());
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onSaved.mock.calls[0][0]).toMatchObject({ account_deletion_grace_days: 30, policy_values: { grace_days: '30' } });
  });

  it('inline validation blocks the request', () => {
    mount();
    fireEvent.change(screen.getByLabelText('مهلة حذف الحساب بالأيام'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('بريد التواصل'), { target: { value: 'not-an-email' } });
    fireEvent.click(save());
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(expect.arrayContaining(['أدخل عددًا بين 1 و90', 'أدخل بريدًا إلكترونيًا صحيحًا']));
    expect(patches).toHaveLength(0);
  });

  it('shows the API refusal under the field it names', async () => {
    patchResponse = () => HttpResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'x', fields: { policy_values: ['return_window: هذا النص يخالف سياسة المتجر'] } } }, { status: 422 });
    mount();
    fireEvent.change(screen.getByLabelText('سياسة الإرجاع'), { target: { value: 'نقبل إرجاعا' } });
    fireEvent.click(save());
    const msg = await screen.findByText('هذا النص يخالف سياسة المتجر');
    expect(msg.closest('div').querySelector('textarea#pv-return_window')).toBeTruthy();
    expect(within(msg.closest('div')).getByLabelText('سياسة الإرجاع')).toBeTruthy();
  });
});
