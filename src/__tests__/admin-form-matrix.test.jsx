// @vitest-environment jsdom
// Code-truth check of the "add product" form: mounts the real screen per category/type on the real schema contract
// (engine shape AND the legacy shape the production API returns when the spec engine is empty) and asserts that no
// choice field is a text input and none is empty. It writes one table row per rendered field to $FORM_MATRIX_OUT.txt
// (default: the OS temp dir) and the laptop HTML to $FORM_MATRIX_OUT-html.txt.
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';

const api = vi.hoisted(() => ({
  getAdminSpecSchema: vi.fn(), getCategories: vi.fn(), getBrands: vi.fn(), getRates: vi.fn(), getSettings: vi.fn(), getProducts: vi.fn(),
}));
vi.mock('../api/admin', () => ({ adminApi: api }));
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import SpecFieldRenderer from '../pages/admin/productForm/SpecFieldRenderer';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), apiError: vi.fn(), actionToast: vi.fn() };
const auth = { user: { name: 'م', role: 'admin' }, isAdmin: true, isStaff: true, logout: vi.fn() };
const TYPE = { laptops: 'laptop', phones: 'phone', accessories: 'accessory' };
const OUT = process.env.FORM_MATRIX_OUT || join(tmpdir(), 'form-matrix');
const d = HAVE_CONTRACTS ? describe : describe.skip;

const engine = () => loadContract('spec-schema').data.map((c) => ({
  type: TYPE[c.category], label: c.category, source: 'db', fields: c.fields.map((f, i) => ({ id: i + 1, ...f })),
  types: c.types.map((t) => ({ key: t.key, label: t.label, fields: t.fields })), subtypes: c.types.map((t) => ({ value: t.key, label: t.label })),
}));
const legacy = () => loadContract('spec-schema-legacy').data;
/** Engine fields whose option lists the server forgot to send. */
const noOptions = () => engine().map((s) => ({ ...s, fields: s.fields.map((f) => ({ ...f, options: [] })), types: s.types.map((t) => ({ ...t, fields: t.fields.map((f) => ({ ...f, options: [] })) })) }));
/** Engine shape with core choice fields typed as plain text (an admin or migration changed the field type). */
const asText = () => engine().map((s) => ({ ...s, fields: s.fields.map((f) => ({ ...f, type: 'text', options: [] })) }));

const mount = (url) => render(
  <AuthContext.Provider value={auth}><ToastContext.Provider value={toast}>
    <MemoryRouter initialEntries={[url]}><Routes><Route path="/admin/products/new" element={<AdminProductFormPage />} /></Routes></MemoryRouter>
  </ToastContext.Provider></AuthContext.Provider>,
);

/** What one rendered field container really contains. */
export function describeControl(el) {
  const opts = (nodes) => [...nodes].map((n) => n.textContent.trim()).filter(Boolean);
  const radios = el.querySelectorAll('[role=radiogroup] button[role=radio]');
  const toggles = el.querySelectorAll('[role=group] button[aria-pressed]');
  const sel = el.querySelector('select');
  const sheet = el.querySelector('button[aria-haspopup=dialog]');
  const text = el.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=file])');
  const area = el.querySelector('textarea');
  const note = el.querySelector('[role=status]');
  let control = 'none'; let list = [];
  if (radios.length && el.querySelector('[role=radiogroup] [aria-checked]') && /نعم/.test(el.textContent) && radios.length === 2) { control = 'segmented'; list = opts(radios); }
  else if (radios.length) { control = 'chips'; list = opts(radios); }
  else if (toggles.length) { control = 'chips(multi)'; list = opts(toggles); }
  else if (sel) { control = 'native select'; list = opts([...sel.options].filter((o) => o.value !== '')); }
  else if (sheet) { control = 'search sheet'; list = []; }
  else if (el.querySelector('button[aria-label*="زيادة"]') && text) control = text.getAttribute('inputmode') === 'numeric' ? 'stepper' : 'number';
  else if (text && (text.getAttribute('inputmode') === 'decimal' || text.getAttribute('inputmode') === 'numeric')) control = 'number';
  else if (area) control = 'textarea';
  else if (text) control = 'text';
  else if (note) control = 'note';
  return { control, list, other: list.some((x) => x === 'أخرى') || Boolean(sel && [...sel.options].some((o) => o.value === 'other')) };
}

const rows = [];
const scan = (cat) => {
  const out = [];
  document.querySelectorAll('section[id^="sec-"], [id^="sec-"]').forEach((sec) => {
    const step = sec.id.replace('sec-', '');
    sec.querySelectorAll('[data-field]').forEach((el) => {
      const name = el.getAttribute('data-field');
      const c = describeControl(el);
      const more = el.closest('[hidden]') ? '+more' : '';
      out.push({ cat, step: step + more, key: name.replace('spec_data.', ''), label: (el.querySelector('label')?.textContent || '').replace('*', '').trim(), required: Boolean(el.querySelector('[aria-hidden=true]')?.textContent === '*'), ...c, n: c.list.length, first3: c.list.slice(0, 3).join(' | ') });
    });
  });
  return out;
};

beforeEach(() => {
  window.localStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  api.getCategories.mockResolvedValue({ data: [{ id: 1, slug: 'laptops' }, { id: 2, slug: 'phones' }, { id: 3, slug: 'accessories' }] });
  api.getBrands.mockResolvedValue({ data: [{ id: 7, name: 'HP' }] });
  api.getRates.mockResolvedValue({ data: [{ rate_sdg: 3000 }] });
  api.getSettings.mockResolvedValue({ data: {} });
  api.getProducts.mockResolvedValue({ data: [] });
});
afterEach(cleanup);

const CORE = { laptop: ['cpu_family', 'ram_gb', 'ram_type', 'storage_gb', 'storage_type', 'screen_inch', 'resolution', 'gpu_kind'], phone: ['storage_gb', 'ram_gb'] };
const SHAPES = { engine, legacy, 'no options': noOptions, 'fields typed text': asText };

d('real form render per category', () => {
  for (const [shape, make] of Object.entries(SHAPES)) {
    for (const type of ['laptop', 'phone', 'accessory']) {
      it(`${shape}: ${type}`, async () => {
        const schemas = make();
        api.getAdminSpecSchema.mockResolvedValue({ data: schemas });
        const subs = type === 'accessory' ? (schemas.find((s) => s.type === 'accessory').types || []).map((t) => t.key) : [''];
        const all = [];
        for (const sub of (subs.length ? subs : [''])) {
          cleanup();
          mount(`/admin/products/new?type=${type}`);
          await waitFor(() => expect(document.getElementById('sec-specs')).toBeTruthy());
          if (sub) {
            const label = schemas.find((s) => s.type === 'accessory').types.find((t) => t.key === sub).label;
            const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === label);
            if (btn) fireEvent.click(btn);
          }
          await new Promise((r) => setTimeout(r, 30));
          all.push(...scan(`${shape}/${type}${sub ? `/${sub}` : ''}`));
        }
        rows.push(...all);
        const specRows = all.filter((r) => r.step.startsWith('specs') || r.step.startsWith('basics') && r.key === 'model');
        // 1) no choice-looking field is a bare text input
        const choiceKeys = new Set(CORE[type] || []);
        const bad = specRows.filter((r) => r.control === 'text' && choiceKeys.has(r.key));
        expect(bad, `choice fields rendered as text: ${JSON.stringify(bad.map((b) => b.cat + '.' + b.key))}`).toEqual([]);
        // 2) core fields render chips or select
        if (type !== 'accessory') {
          CORE[type].forEach((k) => {
            const r = specRows.find((x) => x.key === k);
            expect(r, `${type}.${k} not rendered`).toBeTruthy();
            expect(['chips', 'native select', 'search sheet', 'chips(multi)'], `${shape}/${type}.${k} -> ${r.control}`).toContain(r.control);
            expect(r.n === 0 && r.control !== 'search sheet' ? 'empty' : 'ok', `${type}.${k} has no options`).toBe('ok');
          });
        }
        // 2b) every rendered field whose schema type is a choice renders as a choice control (not text/number/none)
        const sch = type === 'accessory' ? schemas.find((x) => x.type === 'accessory').types?.flatMap((t) => t.fields) || [] : schemas.find((x) => x.type === type).fields;
        const typeOf = (f) => f.type || { segmented: 'select', select: 'select', multi: 'multiselect' }[f.input];
        const wrong = specRows.filter((r) => { const f = sch.find((x) => x.key === r.key); return f && ['select', 'multiselect'].includes(typeOf(f)) && !['chips', 'chips(multi)', 'native select', 'search sheet'].includes(r.control) && !(shape === 'no options' && !CORE[type]?.includes(r.key)); });
        expect(wrong.map((w) => `${w.cat}.${w.key}:${w.control}`)).toEqual([]);
        // 3) no choice control is ever empty
        const empty = specRows.filter((r) => ['chips', 'chips(multi)', 'native select'].includes(r.control) && r.n === 0);
        expect(empty.map((e) => e.cat + '.' + e.key)).toEqual([]);
      });
    }
  }

  it('conditional fields (cpu_gen, gpu_model, ...) render as choices/catalog pickers once their parent is chosen', () => {
    const lap = engine().find((x) => x.type === 'laptop').fields;
    lap.filter((f) => f.when).forEach((f) => {
      const { container, unmount } = render(<SpecFieldRenderer field={f} fields={lap} productType="laptop" specs={{ [f.when.field]: f.when.in[0] }} onChange={() => {}} />);
      const c = describeControl(container);
      rows.push({ cat: 'engine/laptop', step: 'specs(when)', key: f.key, label: f.label, required: false, ...c, n: c.list.length, first3: c.list.slice(0, 3).join(' | ') });
      if (f.type === 'select') expect(['chips', 'native select', 'search sheet']).toContain(c.control);
      unmount();
    });
  });

  it('writes the table', () => {
    const pad = (v, n) => String(v).padEnd(n).slice(0, n);
    const lines = rows.map((r) => [pad(r.cat, 30), pad(r.step, 12), pad(r.key, 18), pad(r.label, 26), r.required ? 'req' : '   ', pad(r.control, 13), pad(r.n, 3), r.other ? 'other' : '     ', r.first3].join(' | '));
    writeFileSync(`${OUT}.txt`, lines.join('\n'));
    const counts = {};
    rows.forEach((r) => { const k = `${r.cat.split('/')[0]} :: ${r.control}`; counts[k] = (counts[k] || 0) + 1; });
    writeFileSync(`${OUT}-counts.txt`, JSON.stringify(counts, null, 1));
  });
});

d('rendered HTML of the first two steps (laptops), written to a file', () => {
  it('writes it', async () => {
    api.getAdminSpecSchema.mockResolvedValue({ data: engine() });
    mount('/admin/products/new?type=laptop');
    await waitFor(() => expect(document.getElementById('sec-specs')).toBeTruthy());
    const html = (id) => document.getElementById(id).outerHTML.replace(/ class="[^"]*"/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>');
    writeFileSync(`${OUT}-html.txt`, `HTML type\n${html('sec-type')}\n\nHTML basics\n${html('sec-basics')}\n`);
  });
});

describe('remembered defaults can never break the renderer', () => {
  it('garbage stored values render as legacy selections, never as a text box', () => {
    const f = { key: 'ram_gb', label: 'حجم الرام', type: 'select', allow_other: true, options: [{ value: '8', label: '8 GB' }, { value: '16', label: '16 GB' }] };
    [{ ram_gb: { x: 1 } }, { ram_gb: ['16'] }, { ram_gb: 16 }, { ram_gb: null }, { ram_gb: '٣٢ GB' }].forEach((specs) => {
      const { container, unmount } = render(<SpecFieldRenderer field={f} specs={specs} lastValue={{ y: 1 }} onChange={() => {}} />);
      expect(container.querySelector('input:not([type=hidden])')).toBeNull();
      unmount();
    });
  });
});
