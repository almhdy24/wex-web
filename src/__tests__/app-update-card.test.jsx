/**
 * @vitest-environment jsdom
 *
 * Admin settings: the 'تحديث التطبيق' card (min_supported_version, latest_version, store_url).
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import AppUpdateCard from '../features/settings/AppUpdateCard';
import { isVersion, isHttpsUrl, compareVersions } from '../features/settings/appUpdateLogic';

const SETTINGS = { min_supported_version: '1.2.0', latest_version: '1.3.0', store_url: 'https://play.google.com/store/apps/details?id=com.wextechnology.wex_app' };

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

const mount = (role = 'admin', settings = SETTINGS) => render(
  <AuthContext.Provider value={{ user: { id: 1, role }, isAuthenticated: true }}>
    <ToastProvider><AppUpdateCard settings={settings} onSaved={() => {}} /></ToastProvider>
  </AuthContext.Provider>,
);
const min = () => screen.getByLabelText('الحد الأدنى المدعوم');
const latest = () => screen.getByLabelText('أحدث إصدار');
const store = () => screen.getByLabelText('رابط المتجر');
const save = () => screen.getByRole('button', { name: 'حفظ' });
const type = (el, value) => fireEvent.change(el, { target: { value } });

describe('appUpdateLogic', () => {
  it('accepts x.y.z only and https urls only', () => {
    expect(['1.3.0', '10.20.300'].every(isVersion)).toBe(true);
    expect(['1.3', 'v1.3.0', '1.3.0.1', '1.a.0', ''].some(isVersion)).toBe(false);
    expect(isHttpsUrl('https://play.google.com/store')).toBe(true);
    expect(isHttpsUrl('http://play.google.com')).toBe(false);
    expect(isHttpsUrl('play.google.com')).toBe(false);
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
  });
});

describe('AppUpdateCard', () => {
  it('renders the three values with Fusha helpers, ltr and placeholders', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'تحديث التطبيق' })).toBeTruthy();
    expect(min().value).toBe('1.2.0');
    expect(latest().value).toBe('1.3.0');
    expect(store().value).toBe(SETTINGS.store_url);
    [min(), latest(), store()].forEach((el) => expect(el.getAttribute('dir')).toBe('ltr'));
    expect(min().getAttribute('placeholder')).toBe('1.3.0');
    expect(store().getAttribute('placeholder')).toBe('https://play.google.com/store/apps/details?id=com.wextechnology.wex_app');
    expect(screen.getByText('التطبيقات الأقدم من هذا الإصدار لا تعمل حتى يحدّث المستخدم. استخدمه بحذر.')).toBeTruthy();
    expect(screen.getByText('يظهر للمستخدمين عرض تحديث اختياري عندما يكون إصدارهم أقدم.')).toBeTruthy();
    expect(screen.getByText('يُستخدم لزر التحديث وطلب التقييم. اتركه فارغًا حتى يُنشر التطبيق في المتجر.')).toBeTruthy();
  });

  it('validates x.y.z and the https url inline and sends nothing', () => {
    mount();
    type(latest(), '1.4');
    type(store(), 'http://example.com');
    fireEvent.click(save());
    const alerts = screen.getAllByRole('alert').map((a) => a.textContent);
    expect(alerts).toEqual(expect.arrayContaining(['أدخل رقم الإصدار بالصيغة 1.2.3.', 'رابط المتجر غير صالح: يجب أن يبدأ بالرمز https:// أو اتركه فارغاً.']));
    expect(patches).toHaveLength(0);
  });

  it('warns when the minimum is above the latest', () => {
    mount();
    expect(screen.queryByTestId('version-order-warning')).toBeNull();
    type(min(), '1.5.0');
    expect(screen.getByTestId('version-order-warning').textContent).toMatch(/1\.5\.0.*1\.3\.0/);
    type(min(), '1.3.0');
    expect(screen.queryByTestId('version-order-warning')).toBeNull();
  });

  it('asks before raising the minimum: cancel keeps the old value and sends nothing', async () => {
    mount();
    type(min(), '1.3.0');
    fireEvent.click(save());
    const dlg = await screen.findByRole('alertdialog');
    expect(dlg.textContent).toContain('1.3.0');
    fireEvent.click(within(dlg).getByRole('button', { name: 'إلغاء' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(patches).toHaveLength(0);
    expect(min().value).toBe('1.2.0');
  });

  it('confirming the raise saves only the minimum', async () => {
    mount();
    type(min(), '1.3.0');
    fireEvent.click(save());
    const dlg = await screen.findByRole('alertdialog');
    fireEvent.click(within(dlg).getByRole('button', { name: /رفع الحد الأدنى/ }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({ min_supported_version: '1.3.0' });
  });

  it('lowering the minimum or editing other keys needs no dialog and sends changed keys only', async () => {
    mount();
    expect(save().disabled).toBe(true);
    type(latest(), '1.4.0');
    type(store(), '');
    expect(save().disabled).toBe(false);
    fireEvent.click(save());
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(patches[0]).toEqual({ latest_version: '1.4.0', store_url: '' });
  });

  it('shows the API 422 field error under the field', async () => {
    patchResponse = () => HttpResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'x', fields: { latest_version: ['أقل إصدار مدعوم يجب ألا يتجاوز أحدث إصدار.'] } } }, { status: 422 });
    mount();
    type(latest(), '1.2.5');
    fireEvent.click(save());
    const msg = await screen.findByText('أقل إصدار مدعوم يجب ألا يتجاوز أحدث إصدار.');
    expect(msg.getAttribute('role')).toBe('alert');
    expect(latest().getAttribute('aria-invalid')).toBe('true');
  });
});

describe('AppUpdateCard roles', () => {
  it('staff: disabled fields, the note once, no save control', () => {
    mount('staff');
    expect(screen.getAllByText('التعديل متاح للمدير فقط')).toHaveLength(1);
    [min(), latest(), store()].forEach((el) => expect(el.disabled).toBe(true));
    expect(screen.queryByRole('button', { name: 'حفظ' })).toBeNull();
  });
  it('admin: enabled fields and no note', () => {
    mount('admin');
    expect(screen.queryByText('التعديل متاح للمدير فقط')).toBeNull();
    [min(), latest(), store()].forEach((el) => expect(el.disabled).toBe(false));
  });
});
