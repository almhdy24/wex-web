// @vitest-environment jsdom
// Round C.7 regression: "add custom option" on the LIVE legacy schema (fields without ids) used to POST
// /admin/spec-fields/undefined/options -> 404 with the storefront wording. Custom values are now local-first:
// applied at once, saved with the product, remembered per category, optional background save that never blocks.
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';
import { ApiError } from '../api/client';

const api = vi.hoisted(() => ({
  getAdminSpecSchema: vi.fn(), getCategories: vi.fn(), getBrands: vi.fn(), getRates: vi.fn(), getSettings: vi.fn(),
  getProducts: vi.fn(), getProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), createBrand: vi.fn(),
  uploadProductImage: vi.fn(), addFieldOption: vi.fn(), getProductImages: vi.fn(),
}));
vi.mock('../api/admin', () => ({ adminApi: api }));
const caps = vi.hoisted(() => ({ value: null }));
vi.mock('../admin/capabilities', async (orig) => ({ ...(await orig()), useCapabilities: () => caps.value }));

import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import { resolveCustom, _keys } from '../pages/admin/productForm/customOptions';

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), apiError: vi.fn(), actionToast: vi.fn() };
const auth = { user: { name: 'م', role: 'admin' }, isAdmin: true, isStaff: true, logout: vi.fn() };
const mount = () => render(
  <AuthContext.Provider value={auth}>
    <ToastContext.Provider value={toast}>
      <MemoryRouter initialEntries={['/admin/products/new?type=laptop']}>
        <Routes><Route path="/admin/products/new" element={<AdminProductFormPage />} /></Routes>
      </MemoryRouter>
    </ToastContext.Provider>
  </AuthContext.Provider>,
);

const OLD_OS = [['win11', 'Windows 11'], ['win10', 'Windows 10'], ['macos', 'macOS'], ['linux', 'Linux'], ['none', 'بدون نظام']]
  .map(([value, label]) => ({ value, label }));
/** The live API today: legacy shape, no field ids, os without the editions. */
const liveLegacy = () => loadContract('spec-schema-legacy').data.map((s) => ({
  ...s, fields: s.fields.map((f) => (f.key === 'os' ? { ...f, options: OLD_OS } : f)),
}));
const TYPE = { laptops: 'laptop', phones: 'phone', accessories: 'accessory' };
/** Engine shape with ids (after the spec import), os with allow_other. */
const engine = () => loadContract('spec-schema').data.map((c) => ({
  type: TYPE[c.category], label: c.category, fields: c.fields.map((f, i) => ({ id: i + 1, ...f })),
  types: c.types.map((t) => ({ key: t.key, label: t.label, fields: t.fields })), subtypes: [],
}));

beforeEach(() => {
  window.localStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  Object.values(toast).forEach((f) => f.mockReset());
  api.getCategories.mockResolvedValue({ data: [{ id: 1, slug: 'laptops' }, { id: 2, slug: 'phones' }, { id: 3, slug: 'accessories' }] });
  api.getBrands.mockResolvedValue({ data: [{ id: 7, name: 'HP' }] });
  api.getRates.mockResolvedValue({ data: [{ rate_sdg: 3000 }] });
  api.getSettings.mockResolvedValue({ data: {} });
  api.getProducts.mockResolvedValue({ data: [] });
  api.createProduct.mockResolvedValue({ data: { id: 55 } });
  caps.value = null;
});
afterEach(cleanup);

const osBox = async () => {
  await screen.findByRole('radiogroup', { name: 'حجم الرام' });
  const more = document.querySelector('[aria-controls="specs-more"]');
  if (more && more.getAttribute('aria-expanded') === 'false') fireEvent.click(more);
  return document.querySelector('[data-field="spec_data.os"]');
};
const addCustom = (box, text) => {
  fireEvent.click(within(box).getByRole('button', { name: 'خيار آخر' }));
  fireEvent.change(within(box).getByRole('textbox', { name: 'خيار آخر' }), { target: { value: text } });
  fireEvent.click(within(box).getByRole('button', { name: 'أضف' }));
};
const saveDraft = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'حفظ كمسودة' }));
  await waitFor(() => expect(api.createProduct).toHaveBeenCalled());
  return api.createProduct.mock.calls[0][0].spec_data;
};
const STOREFRONT = /الصفحة الرئيسية|عد إلى|المتجر للتسوق/;
const d = HAVE_CONTRACTS ? describe : describe.skip;

describe('resolveCustom (pure)', () => {
  const os = (options, extra = {}) => ({ key: 'os', type: 'select', options, ...extra });
  it('a typed edition that the list has selects it (any spelling)', () => {
    const list = [...OLD_OS, { value: 'win11_pro', label: 'Windows 11 Pro' }];
    expect(resolveCustom(os(list), 'windows 11 pro')).toMatchObject({ kind: 'option', value: 'win11_pro' });
    expect(resolveCustom(os(list), 'Win 11 Pro')).toMatchObject({ kind: 'option', value: 'win11_pro' });
  });
  it('a server without the edition: the plain parent value now, with a neutral note', () => {
    const r = resolveCustom(os(OLD_OS), 'Windows 11 Pro');
    expect(r).toMatchObject({ kind: 'base', value: 'win11', label: 'Windows 11 Pro' });
    expect(r.note).toMatch(/Windows 11/);
  });
  it('allow_other: "other" + its text; text field: the catalog spelling', () => {
    expect(resolveCustom(os(OLD_OS, { allow_other: true }), 'Windows 7')).toMatchObject({ kind: 'other', value: 'other', other: 'Windows 7' });
    expect(resolveCustom({ key: 'gpu_model', type: 'text' }, 'Intel(R) Iris(R)Xe Graphics')).toMatchObject({ kind: 'text', value: 'Iris Xe' });
  });
  it('unknown value, strict server: kept locally, nothing selected, never an error', () => {
    expect(resolveCustom(os(OLD_OS), 'ChromeOS')).toMatchObject({ kind: 'local', value: null });
  });
});

d('live legacy schema (no field ids): Add never calls the server', () => {
  beforeEach(() => api.getAdminSpecSchema.mockResolvedValue({ data: liveLegacy() }));

  it('adds "Windows 11 Pro" locally: no request, no red error, product saved with a value the server accepts', async () => {
    mount();
    const box = await osBox();
    addCustom(box, 'Windows 11 Pro');
    expect(api.addFieldOption).not.toHaveBeenCalled();
    expect(within(box).queryByRole('alert')).toBeNull();
    expect(document.body.textContent).not.toMatch(STOREFRONT);
    expect((await within(box).findByRole('status')).textContent).toMatch(/هذا المتصفح/);
    expect(await saveDraft()).toMatchObject({ os: 'win11' });
  });

  it('remembers the value for this category and offers it as a chip next time', async () => {
    mount();
    addCustom(await osBox(), 'Windows 11 Pro');
    cleanup();
    mount();
    const box = await osBox();
    expect(within(box).getByTestId('custom-chips-os').textContent).toContain('Windows 11 Pro');
    expect(JSON.parse(window.localStorage.getItem(_keys.MEMORY_KEY)).laptop.os).toEqual(['Windows 11 Pro']);
  });
});

d('engine schema (ids): optional shared save that never blocks', () => {
  beforeEach(() => {
    api.getAdminSpecSchema.mockResolvedValue({ data: engine() });
    caps.value = { known: true, features: new Set(['version', 'spec_option_add', 'spec_os_editions']), specEngine: true };
  });

  it.each([
    ['route 404', () => new ApiError('الرابط المطلوب غير موجود. عد إلى الصفحة الرئيسية للمتجر.', 404, null, null, { code: 'NOT_FOUND' })],
    ['network failure', () => new ApiError('x', 0, null, null, { code: 'NETWORK_ERROR' })],
  ])('%s on the background save: value stays on the product, no red error, saved with the product', async (_n, err) => {
    api.addFieldOption.mockRejectedValue(err());
    mount();
    const box = await osBox();
    addCustom(box, 'Windows 7');
    await waitFor(() => expect(api.addFieldOption).toHaveBeenCalledWith(expect.any(Number), 'Windows 7', expect.objectContaining({ timeoutMs: 15000 })));
    expect(within(box).queryByRole('alert')).toBeNull();
    expect(document.body.textContent).not.toMatch(STOREFRONT);
    expect(await saveDraft()).toMatchObject({ os: 'other', os_other: 'Windows 7' });
  });

  it('a value the list already has is selected without any request', async () => {
    mount();
    addCustom(await osBox(), 'windows 11 pro');
    expect(api.addFieldOption).not.toHaveBeenCalled();
    expect(await saveDraft()).toMatchObject({ os: 'win11_pro' });
  });
});
