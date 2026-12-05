// @vitest-environment jsdom
// Schema answers the production API can give (engine shape, legacy shape, missing options): the form always shows chips
// or selects for the core laptop/phone fields and says so in the diagnostics line.
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { normalizeField, normalizeSchema, schemaDiagnostics } from '../pages/admin/productForm/schemaShape';
import { FALLBACK_OPTIONS } from '../data/fallbackOptions';
import SpecsSection from '../pages/admin/productForm/SpecsSection';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';

afterEach(cleanup);
const d = HAVE_CONTRACTS ? describe : describe.skip;

describe('normalizeField', () => {
  it('derives type from the legacy input and max_length from max', () => {
    expect(normalizeField({ key: 'x', input: 'segmented', options: [{ value: 'a', label: 'a' }] }).type).toBe('select');
    expect(normalizeField({ key: 'x', input: 'multi', options: [{ value: 'a', label: 'a' }] }).type).toBe('multiselect');
    expect(normalizeField({ key: 'model', input: 'text', max: 80 })).toMatchObject({ type: 'text', max_length: 80, _legacy: true });
  });
  it('gives a core field without options its built-in list and marks it', () => {
    const f = normalizeField({ key: 'ram_gb', label: 'حجم الرام', type: 'select', options: [] }, 'laptop');
    expect(f.options.map((o) => o.value)).toEqual(['4', '8', '16', '32', '64']);
    expect(f._fallback).toBe(true);
    const t = normalizeField({ key: 'storage_type', type: 'text' }, 'laptop');
    expect(t.type).toBe('multiselect');
  });
  it('leaves server options and non-core fields alone, and is idempotent', () => {
    const own = { key: 'ram_gb', type: 'select', options: [{ value: '12', label: '12 GB' }] };
    expect(normalizeField(own, 'laptop').options).toEqual(own.options);
    expect(normalizeField({ key: 'weight', type: 'number' }, 'laptop')).toMatchObject({ type: 'number' });
    const once = normalizeField({ key: 'ram_gb', type: 'select', options: [] }, 'phone');
    expect(normalizeField(once, 'phone')).toEqual(once);
  });
});

d('built-in lists stay equal to the API seed', () => {
  it('FALLBACK_OPTIONS match docs/contracts/spec-schema.json (type and option values)', () => {
    const j = loadContract('spec-schema').data;
    Object.entries({ laptop: 'laptops', phone: 'phones' }).forEach(([t, cat]) => {
      const fields = j.find((c) => c.category === cat).fields;
      Object.entries(FALLBACK_OPTIONS[t]).forEach(([k, fb]) => {
        const f = fields.find((x) => x.key === k);
        expect(f.type, `${t}.${k}`).toBe(fb.type);
        expect(f.options.map((o) => o.value), `${t}.${k}`).toEqual(fb.options.map((o) => o.value));
      });
    });
  });
});

const sectionProps = (fields) => ({ form: { type: 'laptop', subcategory: '', specs: {} }, fields, errors: {}, setSpec() {}, setOther() {}, setSpecs() {}, quick: false });
describe('diagnostics line', () => {
  it('names the legacy shape and the fields filled from the built-in lists', () => {
    const fields = normalizeSchema({ type: 'laptop', fields: [{ key: 'ram_gb', label: 'حجم الرام', input: 'segmented', required: true, options: [] }] }).fields;
    expect(schemaDiagnostics(fields)).toEqual({ fallbackKeys: ['حجم الرام'], legacy: true });
    const { getByTestId, container } = render(<SpecsSection {...sectionProps(fields)} />);
    expect(getByTestId('schema-diag').textContent).toMatch(/الصيغة القديمة/);
    expect(getByTestId('schema-diag').textContent).toMatch(/حجم الرام/);
    expect(container.querySelectorAll('[role=radiogroup] button[role=radio]').length).toBeGreaterThanOrEqual(5);
    expect(container.querySelector('input:not([type=hidden])')).toBeNull();
  });
  it('shows no diagnostics for a healthy engine answer', () => {
    const fields = normalizeSchema({ type: 'laptop', fields: [{ key: 'ram_gb', label: 'حجم الرام', type: 'select', options: [{ value: '8', label: '8 GB' }] }] }).fields;
    const { queryByTestId } = render(<SpecsSection {...sectionProps(fields)} />);
    expect(queryByTestId('schema-diag')).toBeNull();
  });
});
