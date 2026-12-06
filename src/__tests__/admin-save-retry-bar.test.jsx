// @vitest-environment jsdom
// A save that fails on the network keeps the form on this device (local draft), keeps "unsaved", shows a calm note
// (no red), and retries by itself with backoff. The action bar is one compact row with the state in it.
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';
import { ApiError } from '../api/client';

const api = vi.hoisted(() => ({
  getAdminSpecSchema: vi.fn(), getCategories: vi.fn(), getBrands: vi.fn(), getRates: vi.fn(), getSettings: vi.fn(),
  getProducts: vi.fn(), getProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), createBrand: vi.fn(),
  uploadProductImage: vi.fn(), addFieldOption: vi.fn(), getProductImages: vi.fn(),
}));
vi.mock('../api/admin', () => ({ adminApi: api }));

import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import SaveBar from '../pages/admin/productForm/SaveBar';
import { RETRY_DELAYS_MS, retryDelay } from '../pages/admin/productForm/useProductSave';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), apiError: vi.fn(), actionToast: vi.fn() };
const auth = { user: { name: 'م', role: 'admin' }, isAdmin: true, isStaff: true, logout: vi.fn() };
const mount = () => render(
  <AuthContext.Provider value={auth}>
    <ToastContext.Provider value={toast}>
      <MemoryRouter initialEntries={['/admin/products/new?type=laptop']}>
        <Routes><Route path="/admin/products/new" element={<AdminProductFormPage />} /><Route path="/admin/products/:id/edit" element={<div />} /></Routes>
      </MemoryRouter>
    </ToastContext.Provider>
  </AuthContext.Provider>,
);
const TYPE = { laptops: 'laptop', phones: 'phone', accessories: 'accessory' };
const schemas = HAVE_CONTRACTS ? loadContract('spec-schema').data.map((c) => ({
  type: TYPE[c.category], label: c.category, fields: c.fields.map((f, i) => ({ id: i + 1, ...f })),
  types: c.types.map((t) => ({ key: t.key, label: t.label, fields: t.fields })), subtypes: [],
})) : [];

beforeEach(() => {
  window.localStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  api.getAdminSpecSchema.mockResolvedValue({ data: schemas });
  api.getCategories.mockResolvedValue({ data: [{ id: 1, slug: 'laptops' }, { id: 2, slug: 'phones' }, { id: 3, slug: 'accessories' }] });
  api.getBrands.mockResolvedValue({ data: [] });
  api.getRates.mockResolvedValue({ data: [{ rate_sdg: 3000 }] });
  api.getSettings.mockResolvedValue({ data: {} });
  api.getProducts.mockResolvedValue({ data: [] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const d = HAVE_CONTRACTS ? describe : describe.skip;
d('save on a failing network', () => {
  it('keeps the local draft and "unsaved", shows no red error, and retries by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.createProduct.mockRejectedValueOnce(new ApiError('x', 0, null, null, { code: 'NETWORK_ERROR', requestId: 'r1' })).mockResolvedValue({ data: { id: 55 } });
    mount();
    const ram = await screen.findByRole('radiogroup', { name: 'حجم الرام' });
    fireEvent.click(within(ram).getAllByRole('radio')[1]);
    await act(async () => { vi.advanceTimersByTime(900); }); // local draft writer (debounced)
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'حفظ كمسودة' }));
    await waitFor(() => expect(api.createProduct).toHaveBeenCalledTimes(1));
    const bar = document.querySelector('[data-action-bar]');
    await waitFor(() => expect(bar.textContent).toMatch(/لم يُحفظ بعد/));
    expect(within(bar).queryByRole('alert')).toBeNull();
    expect(bar.textContent).toMatch(/غير محفوظ/);
    expect(bar.textContent).toContain('r1');
    expect(window.localStorage.getItem('wex_admin_product_draft_v2_new')).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(RETRY_DELAYS_MS[0] + 50); });
    await waitFor(() => expect(api.createProduct).toHaveBeenCalledTimes(2));
    expect(api.createProduct.mock.calls[1][0].status).toBe('draft');
  });
});

describe('retry backoff', () => {
  it('grows and then stays at two minutes', () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelay)).toEqual([5000, 15000, 30000, 60000, 120000, 120000]);
  });
});

describe('compact action bar', () => {
  const props = { dirty: true, saving: false, onDraft: vi.fn(), onPublish: vi.fn(), publishLabel: 'حفظ التعديلات', draftLabel: 'إخفاء عن المتجر…', state: 'published', onCopyRef: vi.fn(), onDismissError: vi.fn() };
  it('one row: state text, a more menu, ONE primary button; hide lives in the menu', () => {
    render(<SaveBar {...props} />);
    const bar = document.querySelector('[data-action-bar]');
    expect(screen.getByTestId('savebar-state').textContent).toBe('منشور · غير محفوظ');
    expect(within(bar).getAllByRole('button').map((b) => b.getAttribute('aria-label') || b.textContent)).toEqual(['إجراءات أخرى', 'حفظ التعديلات']);
    expect(screen.queryByText('إخفاء عن المتجر…')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'إخفاء عن المتجر…' }));
    expect(props.onDraft).toHaveBeenCalled(); // the page asks for confirmation before hiding
  });
  it.each([['hidden', 'مخفي عن المتجر'], ['draft', 'مسودة'], ['new', 'جهاز جديد']])('state %s reads "%s"', (state, text) => {
    render(<SaveBar {...props} dirty={false} state={state} />);
    expect(screen.getByTestId('savebar-state').textContent).toBe(text);
  });
  it('layout lint: one nowrap row of 48px controls (about 64px with padding), no full-width stacked buttons', () => {
    const css = readFileSync(resolve(__dirname, '../pages/admin/productForm/SaveBar.module.css'), 'utf8');
    expect(css).toMatch(/\.row \{[^}]*flex-wrap: nowrap[^}]*min-block-size: 48px/);
    expect(css).toMatch(/\.moreBtn \{[^}]*block-size: 48px/);
    expect(css).not.toMatch(/\.actions > \*|flex: 1 1 140px|flex-direction: column[^}]*\}\s*\.actions/);
    const jsx = readFileSync(resolve(__dirname, '../pages/admin/productForm/SaveBar.jsx'), 'utf8');
    expect(jsx.match(/<Button /g)).toHaveLength(1);
    const page = readFileSync(resolve(__dirname, '../pages/admin/AdminProductFormPage.jsx'), 'utf8');
    expect(page).toMatch(/onDraft=\{\(\) => \(isPublished \? setConfirmHide\(true\)/); // hide keeps its confirm
  });
});
