// @vitest-environment jsdom
// Round C.6 B: validation timing (blur / Publish, never while typing, never for a draft), one fixable message per
// field, summary jump into collapsed regions, server error mapping, legacy values.
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';
import { missingSummary, calmServerMessage, focusInvalidField, firstInvalidKey } from '../utils/formValidation';
import { validateProduct, classifySaveError, isPlaceholderName, EMPTY_FORM } from '../pages/admin/productForm/payload';

const TYPE = { laptops: 'laptop', phones: 'phone', accessories: 'accessory' };
const schemas = HAVE_CONTRACTS ? loadContract('spec-schema').data.map((c) => ({
  type: TYPE[c.category], label: c.category, fields: c.fields.map((f, i) => ({ id: i + 1, ...f })), types: c.types.map((t) => ({ key: t.key, label: t.label, fields: t.fields })), subtypes: [],
})) : [];
const api = vi.hoisted(() => ({
  getAdminSpecSchema: vi.fn(), getCategories: vi.fn(), getBrands: vi.fn(), getRates: vi.fn(), getSettings: vi.fn(),
  getProducts: vi.fn(), getProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(),
}));
vi.mock('../api/admin', () => ({ adminApi: api }));
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), apiError: vi.fn(), actionToast: vi.fn() };
const auth = { user: { name: 'م', role: 'admin' }, isAdmin: true, isStaff: true, logout: vi.fn() };
const mount = () => render(
  <AuthContext.Provider value={auth}><ToastContext.Provider value={toast}>
    <MemoryRouter initialEntries={['/admin/products/new?type=laptop']}><Routes><Route path="/admin/products/new" element={<AdminProductFormPage />} /></Routes></MemoryRouter>
  </ToastContext.Provider></AuthContext.Provider>,
);
beforeEach(() => {
  window.localStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  api.getAdminSpecSchema.mockResolvedValue({ data: schemas });
  api.getCategories.mockResolvedValue({ data: [{ id: 1, slug: 'laptops' }] });
  api.getBrands.mockResolvedValue({ data: [] });
  api.getRates.mockResolvedValue({ data: [] });
  api.getSettings.mockResolvedValue({ data: {} });
  api.getProducts.mockResolvedValue({ data: [] });
});
afterEach(cleanup);
const ready = () => screen.findByRole('radiogroup', { name: 'حجم الرام' });
const errOf = (k) => document.querySelector(`[data-field="${k}"] [role="alert"]`)?.textContent || '';
const input = (id) => document.getElementById(id);

describe('timing: no error before blur or Publish, none while typing', () => {
  it('a fresh form shows no error and no summary', async () => {
    mount(); await ready();
    expect(document.querySelectorAll('[aria-invalid="true"], [role="alert"]').length).toBe(0);
    expect(screen.queryByRole('button', { name: /ينقص/ })).toBeNull();
  });
  it('typing never shows an error; leaving the field does, with what to do', async () => {
    mount(); await ready();
    fireEvent.change(input('f-name'), { target: { value: 'ab' } });
    expect(errOf('name')).toBe('');
    fireEvent.blur(input('f-name'));
    await waitFor(() => expect(errOf('name')).toMatch(/3 أحرف على الأقل/));
    fireEvent.change(input('f-name'), { target: { value: 'HP ProBook' } });
    expect(errOf('name')).toBe(''); // cleared as soon as it is edited, shown again only after the next blur
    fireEvent.blur(input('f-name'));
    await new Promise((r) => setTimeout(r, 20));
    expect(errOf('name')).toBe('');
  });
  it('price: zero is explained on blur', async () => {
    mount(); await ready();
    fireEvent.change(input('f-price_aed'), { target: { value: '0' } });
    expect(errOf('price_aed')).toBe('');
    fireEvent.blur(input('f-price_aed'));
    await waitFor(() => expect(errOf('price_aed')).toBe('السعر يجب أن يزيد على صفر'));
  });
  it('only the invalid field is marked: no section turns red', async () => {
    mount(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    await screen.findByRole('button', { name: /ينقص/ });
    expect(document.querySelectorAll('section[class*="sectionInvalid"]').length).toBe(0);
    document.querySelectorAll('section').forEach((s) => expect(s.getAttribute('aria-invalid')).toBeNull());
    expect(document.querySelector('[data-field="name"]').getAttribute('data-field')).toBe('name');
  });
});

describe('Publish summary and jump', () => {
  it('the summary recounts live and tapping it focuses the first invalid field', async () => {
    mount(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    const summary = await screen.findByRole('button', { name: /ينقص/ });
    const before = summary.textContent;
    const n = Number(before.match(/\d+/)?.[0] || 0);
    fireEvent.change(input('f-name'), { target: { value: 'HP ProBook 440' } });
    await waitFor(() => expect(screen.getByRole('button', { name: /ينقص/ }).textContent).not.toBe(before));
    fireEvent.click(screen.getByRole('button', { name: /ينقص/ }));
    await waitFor(() => expect(document.activeElement?.id).toBe('f-price_aed'));
    expect(n).toBeGreaterThan(1);
  });
  it('a required choice says which chip group to tap', async () => {
    mount(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    await screen.findByRole('button', { name: /ينقص/ });
    expect(errOf('spec_data.ram_gb')).toBe('اختر حجم الرام من الخيارات');
  });
});

describe('focusInvalidField opens a collapsed region first', () => {
  it('clicks the opener of the hidden ancestor, then focuses', () => {
    document.body.innerHTML = '<button id="o" aria-controls="more" aria-expanded="false">more</button><div id="more" hidden><div data-field="sku"><input id="f-sku"></div></div>';
    document.getElementById('o').addEventListener('click', () => { document.getElementById('more').hidden = false; document.getElementById('o').setAttribute('aria-expanded', 'true'); });
    expect(focusInvalidField('sku')).toBe(true);
    expect(document.getElementById('more').hidden).toBe(false);
    expect(document.activeElement.id).toBe('f-sku');
    expect(focusInvalidField('nope')).toBe(false);
    document.body.innerHTML = ''; // the fixture must not leak ids into later tests
  });
  it('firstInvalidKey follows the given order', () => {
    expect(firstInvalidKey({ b: 'x', a: 'y' }, ['a', 'b'])).toBe('a');
    expect(firstInvalidKey({}, [])).toBeNull();
  });
});

describe('cross-field rules', () => {
  const base = { ...EMPTY_FORM, type: 'laptop', name: 'HP ProBook 440', price_aed: '900', specs: {} };
  it('price above zero, compare-at above price, whole stock, real name', () => {
    expect(validateProduct({ ...base, price_aed: '0' }, []).price_aed).toBe('السعر يجب أن يزيد على صفر');
    expect(validateProduct({ ...base, price_aed: '' }, []).price_aed).toBe('اكتب السعر بالدرهم');
    expect(validateProduct({ ...base, compare_at_price: '800' }, []).compare_at_price).toBe('السعر قبل الخصم يجب أن يزيد على سعر البيع (900)');
    expect(validateProduct({ ...base, compare_at_price: '1000' }, []).compare_at_price).toBeUndefined();
    expect(validateProduct({ ...base, stock_quantity: 2.5 }, []).stock_quantity).toMatch(/رقماً صحيحاً/);
    expect(validateProduct({ ...base, name: 'مسودة 14:20' }, []).name).toMatch(/الاسم المؤقت/);
    expect(isPlaceholderName('HP مسودة')).toBe(false);
  });
  it('a draft never validates', () => {
    expect(validateProduct({ ...EMPTY_FORM }, [], { draft: true })).toEqual({});
  });
  it('legacy saved values and filled required fields are never errors', () => {
    const ram = { key: 'ram_gb', label: 'حجم الرام', type: 'select', required: true, options: [{ value: '8', label: '8 GB' }] };
    expect(validateProduct({ ...base, specs: { ram_gb: '24' } }, [ram])).toEqual({});
    expect(validateProduct({ ...base, specs: { ram_gb: '32GB' } }, [ram])).toEqual({});
    expect(validateProduct({ ...base, specs: {} }, [ram])['spec_data.ram_gb']).toBe('اختر حجم الرام من الخيارات');
  });
});

describe('SKU uniqueness (server check on blur)', () => {
  it('a taken SKU is explained on the SKU field', async () => {
    api.getProducts.mockResolvedValue({ data: [{ id: 99, sku: 'HP-1' }] });
    mount(); await ready();
    fireEvent.click(document.querySelector('[aria-controls="basics-more"]'));
    fireEvent.change(input('f-sku'), { target: { value: 'hp-1' } });
    await new Promise((r) => setTimeout(r, 20)); // a real blur comes long after the last keystroke
    fireEvent.blur(input('f-sku'));
    await waitFor(() => expect(errOf('sku')).toBe('رمز المنتج مستخدم لجهاز آخر، اكتب رمزاً مختلفاً'));
  });
});

describe('server errors', () => {
  const describe_ = (m, extra = {}) => ({ message: m, status: 422, code: 'VALIDATION_FAILED', ...extra });
  const fields = [{ key: 'ram_gb', label: 'حجم الرام', type: 'select' }, { key: 'model', label: 'الموديل', type: 'text' }];
  it('maps by key; a choice error names the option group; English text gets a fixable Arabic line', () => {
    const info = classifySaveError({ fields: { 'spec_data.ram_gb': 'The value is not in the list', sku: 'SKU already exists' } }, (e) => describe_('تعذر'), fields);
    expect(info.fieldErrors['spec_data.ram_gb']).toBe('اختر حجم الرام من الخيارات المعروضة');
    expect(info.fieldErrors.sku).toBe('رمز المنتج: عدّل القيمة ثم احفظ');
    expect(info.kind).toBe('validation');
  });
  it('an unknown error is one calm Arabic line, never JSON or English', () => {
    const info = classifySaveError(new Error('x'), () => ({ message: '{"error":"SQLSTATE[23000]"}', status: 500, requestId: 'R-1' }), []);
    expect(info.message).toBe(calmServerMessage('{"error":"x"}'));
    expect(info.message).not.toMatch(/[{}"A-Za-z]/);
    expect(info.requestId).toBe('R-1');
  });
});

describe('missingSummary', () => {
  it('Arabic count forms with Western digits', () => {
    expect(missingSummary(0)).toBe('');
    expect(missingSummary(1)).toBe('ينقص حقل واحد');
    expect(missingSummary(2)).toBe('ينقص حقلان');
    expect(missingSummary(3)).toBe('ينقص 3 حقول');
    expect(missingSummary(11)).toBe('ينقص 11 حقلاً');
  });
});

describe('forms without data-field markers: first message gets the focus', () => {
  it('focuses the control above the first field message (coupons, offers, settings, categories)', async () => {
    const { focusFirstFieldMessage } = await import('../utils/formValidation');
    document.body.innerHTML = '<div><label>a</label><input id="a"></div><div><label>b</label><input id="b"><p role="alert">اكتب القيمة</p></div><div aria-live="polite"><p role="alert">toast</p></div>';
    expect(focusFirstFieldMessage()).toBe(true);
    expect(document.activeElement.id).toBe('b');
    document.body.innerHTML = '';
  });
});
