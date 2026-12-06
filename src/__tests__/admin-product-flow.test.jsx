// @vitest-environment jsdom
// Product form flows on the real schema fixture: chips/select/sheet pickers, processor autofill, remembered defaults,
// "More details", publish-missing message, draft without validation, copy product and "add another".
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';

const TYPE = { laptops: 'laptop', phones: 'phone', accessories: 'accessory' };
const schemas = HAVE_CONTRACTS ? loadContract('spec-schema').data.map((c) => ({
  type: TYPE[c.category], label: c.category, fields: c.fields.map((f, i) => ({ id: i + 1, ...f })),
  types: c.types.map((t) => ({ key: t.key, label: t.label, fields: t.fields })), subtypes: [],
})) : [];

const api = vi.hoisted(() => ({
  getAdminSpecSchema: vi.fn(), getCategories: vi.fn(), getBrands: vi.fn(), getRates: vi.fn(), getSettings: vi.fn(),
  getProducts: vi.fn(), getProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), createBrand: vi.fn(),
  uploadProductImage: vi.fn(), addFieldOption: vi.fn(), getProductImages: vi.fn(),
}));
vi.mock('../api/admin', () => ({ adminApi: api }));

import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), apiError: vi.fn(), actionToast: vi.fn() };
const auth = { user: { name: 'م', role: 'admin' }, isAdmin: true, isStaff: true, logout: vi.fn() };
const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}{l.search}</div>; };

const mount = (url) => render(
  <AuthContext.Provider value={auth}>
    <ToastContext.Provider value={toast}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/admin/products/new" element={<AdminProductFormPage />} />
          <Route path="/admin/products" element={<Where />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </ToastContext.Provider>
  </AuthContext.Provider>,
);

beforeEach(() => {
  window.localStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  Object.values(toast).forEach((f) => f.mockReset());
  api.getAdminSpecSchema.mockResolvedValue({ data: schemas });
  api.getCategories.mockResolvedValue({ data: [{ id: 1, slug: 'laptops' }, { id: 2, slug: 'phones' }, { id: 3, slug: 'accessories' }] });
  api.getBrands.mockResolvedValue({ data: [{ id: 7, name: 'HP' }] });
  api.getRates.mockResolvedValue({ data: [{ rate_sdg: 3000 }] });
  api.getSettings.mockResolvedValue({ data: {} });
  api.getProducts.mockResolvedValue({ data: [] });
  api.createProduct.mockResolvedValue({ data: { id: 55 } });
  api.updateProduct.mockResolvedValue({ data: { id: 55 } });
});
afterEach(cleanup);

const ready = async () => { await screen.findByRole('radiogroup', { name: 'حجم الرام' }); };
const ramGroup = () => screen.getByRole('radiogroup', { name: 'حجم الرام' });

describe('pickers on the laptop form', () => {
  it('RAM size is chips, generation and colour are native selects, no text input for any choice', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    expect(within(ramGroup()).getAllByRole('radio').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByRole('combobox', { name: 'اللون' }).tagName).toBe('SELECT');
    ['حجم الرام', 'نوع الرام', 'سعة التخزين', 'الدقة', 'نوع الشاشة'].forEach((n) => {
      const el = screen.queryByRole('radiogroup', { name: n });
      if (el) expect(el.querySelector('input')).toBeNull();
    });
  });

  it('"More details" keeps rarely used fields collapsed until opened', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    const more = document.querySelector('[aria-controls="specs-more"]');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById('specs-more').hidden).toBe(true);
    fireEvent.click(more);
    expect(document.getElementById('specs-more').hidden).toBe(false);
  });
});

describe('processor picker (brand -> family -> model autofill)', () => {
  it('narrows the models to the chosen family and fills generation when a known model is picked', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    fireEvent.change(screen.getByRole('combobox', { name: 'المعالج' }), { target: { value: 'i5' } });
    const model = await screen.findByRole('combobox', { name: 'رقم المعالج' }); // 20 Core i5 entries -> native select
    const labels = within(model).getAllByRole('option').map((o) => o.textContent);
    expect(labels.some((l) => /Core i5-8350U/.test(l))).toBe(true);
    expect(labels.some((l) => /Ryzen|Core i7/.test(l))).toBe(false);
    fireEvent.change(model, { target: { value: '8350U' } });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'جيل المعالج' }).value).toBe('8'));
    expect(screen.getByText(/4 أنوية · 1.7 GHz/)).toBeTruthy();
  });

  it('an unknown processor is typed through "other" as free text and kept', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    fireEvent.change(screen.getByRole('combobox', { name: 'المعالج' }), { target: { value: 'ryzen3' } });
    const model = await screen.findByRole('radiogroup', { name: 'رقم المعالج' }); // one Ryzen 3 entry: chips + other
    expect(within(model).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Ryzen 3 3200U', 'أخرى']);
    fireEvent.click(within(model).getByRole('radio', { name: 'أخرى' }));
    const box = screen.getByPlaceholderText('اكتب الموديل');
    fireEvent.change(box, { target: { value: '5300U' } });
    expect(screen.getByPlaceholderText('اكتب الموديل').value).toBe('5300U');
  });
});

describe('remembered defaults', () => {
  it('prefills the last used values for the category and puts the remembered chip first', async () => {
    window.localStorage.setItem('wex.admin.productDefaults.laptop', JSON.stringify({ specs: { ram_gb: '16', storage_type: ['SSD'] }, condition: 'refurbished' }));
    mount('/admin/products/new?type=laptop');
    await ready();
    await waitFor(() => expect(within(ramGroup()).getAllByRole('radio')[0].getAttribute('aria-checked')).toBe('true'));
    expect(within(ramGroup()).getAllByRole('radio')[0].textContent).toBe('16 GB');
  });
});

describe('publish and draft', () => {
  it('Publish says which required fields are missing and sends nothing', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    // nothing is red and no summary shows before the person touched anything or tapped Publish
    expect(screen.queryByRole('button', { name: /ينقص/ })).toBeNull();
    expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    const summary = await screen.findByRole('button', { name: /ينقص/ });
    expect(summary.textContent).toMatch(/^ينقص (\d+ حقول|\d+ حقلاً|حقلان|حقل واحد)$/);
    expect(document.querySelector('[data-field="name"] [role="alert"]').textContent).toMatch(/اكتب اسم الجهاز/);
    expect(document.querySelector('[data-field="price_aed"] [role="alert"]').textContent).toMatch(/اكتب السعر/);
    expect(api.createProduct).not.toHaveBeenCalled();
  });

  it('Save draft never blocks on validation: an unnamed draft is stored with a placeholder name', async () => {
    mount('/admin/products/new?type=laptop');
    await ready();
    // the secondary action lives in the bar's "more" menu (one compact row)
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'حفظ كمسودة' }));
    await waitFor(() => expect(api.createProduct).toHaveBeenCalled());
    const body = api.createProduct.mock.calls[0][0];
    expect(body.status).toBe('draft');
    expect(body.name).toMatch(/^مسودة/);
  });

  it('Save draft without a category stays on the device and says so', async () => {
    mount('/admin/products/new');
    await waitFor(() => expect(screen.getByRole('button', { name: 'إجراءات أخرى' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'حفظ كمسودة' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/على هذا الجهاز/)));
    expect(api.createProduct).not.toHaveBeenCalled();
  });
});

describe('copy product and add another', () => {
  const source = {
    id: 9, type: 'laptop', name: 'HP ProBook 440 G7', brand_id: 7, brand_name: 'HP', condition: 'used_imported', price_aed: 1200, stock_quantity: 4,
    sku: 'HP-1', serial_number: 'SN1', status: 'published', spec_data: { model: '440 G7', ram_gb: '16', storage_gb: '512' }, images: [],
  };
  it('copies specs and price, empties sku and serial, highlights what must differ and blocks publishing under the old name', async () => {
    api.getProduct.mockResolvedValue({ data: source });
    mount('/admin/products/new?copy=9');
    await ready();
    expect(ramGroup().querySelector('[aria-checked="true"]').textContent).toBe('16 GB');
    expect(document.getElementById('f-price_aed').value).toBe('1200');
    expect(document.getElementById('f-name').value).toMatch(/\(نسخة\)$/);
    expect(document.getElementById('f-sku').value).toBe('');
    expect(document.querySelectorAll('[data-confirm="true"]').length).toBeGreaterThanOrEqual(2); // name, stock (+ serial)
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    expect(await screen.findByText(/راجع اسم النسخة/)).toBeTruthy();
    expect(api.createProduct).not.toHaveBeenCalled();
    fireEvent.change(document.getElementById('f-name'), { target: { value: 'HP ProBook 440 G7 i7' } });
    await waitFor(() => expect(document.querySelector('[data-field="name"]').getAttribute('data-confirm')).toBeNull());
  });

  it('after publishing, the toast offers "add another like this" which opens a copy of the new product', async () => {
    api.getProduct.mockResolvedValue({ data: { ...source, id: 55 } });
    mount('/admin/products/new?type=laptop');
    await ready();
    fireEvent.change(document.getElementById('f-name'), { target: { value: 'HP ProBook 440 G7' } });
    fireEvent.change(document.getElementById('f-price_aed'), { target: { value: '900' } });
    fireEvent.change(document.getElementById('f-spec_data-model'), { target: { value: '440 G7' } });
    fireEvent.click(within(ramGroup()).getByRole('radio', { name: '8 GB' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'نوع التخزين' })).getByRole('button', { name: /NVMe/ }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'سعة التخزين' })).getByRole('radio', { name: '256 GB' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'المعالج' }), { target: { value: 'i5' } });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'نوع الرام' })).getAllByRole('radio')[1]);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'حجم الشاشة' })).getByRole('radio', { name: /15.6/ }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'بطاقة الرسوميات' })).getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'نشر' }));
    await waitFor(() => expect(api.createProduct).toHaveBeenCalled());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [, , action] = toast.success.mock.calls.at(-1);
    expect(action.label).toBe('إضافة جهاز مشابه');
    // the choices are remembered for the next product of the category
    expect(JSON.parse(window.localStorage.getItem('wex.admin.productDefaults.laptop')).specs.ram_gb).toBe('8');
    await act(async () => { action.onClick(); });
    await waitFor(() => expect(screen.getAllByTestId('where').some((e) => e.textContent === '/admin/products/new?copy=55')).toBe(true));
  });
});
