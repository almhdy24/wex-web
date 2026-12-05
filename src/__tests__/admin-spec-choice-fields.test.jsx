// @vitest-environment jsdom
// Regression guard: every enum-like spec field of the REAL schema (wex-api/docs/contracts/spec-schema.json, generated from
// SpecSeedData) renders as chips (<= 8 options), a native select (9..30) or a search sheet button (> 30), never as a
// text input. Root cause of the old bug: choice fields became text inputs (Combobox) once they had more than 6 options.
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import SpecFieldRenderer from '../pages/admin/productForm/SpecFieldRenderer';
import { CHIP_MAX, SELECT_MAX } from '../components/admin/Picker';
import { HAVE_CONTRACTS, SKIP_NOTE, loadContract } from './helpers/contract';

afterEach(cleanup);
const d = HAVE_CONTRACTS ? describe : describe.skip;
if (!HAVE_CONTRACTS) console.warn(SKIP_NOTE);

const CHOICE = new Set(['select', 'multiselect']);
const allFields = (schema) => schema.data.flatMap((c) => [
  ...c.fields.map((f) => ({ ...f, cat: c.category })),
  ...c.types.flatMap((t) => t.fields.map((f) => ({ ...f, cat: `${c.category}/${t.key}` }))),
]);

// The fields the product form treats as choices: the schema MUST give them options.
const MUST_BE_CHOICES = {
  laptops: ['cpu_brand', 'cpu_family', 'cpu_gen', 'ram_gb', 'ram_type', 'storage_gb', 'storage_type', 'screen_inch', 'resolution', 'panel', 'gpu_kind', 'os', 'color'],
  phones: ['storage_gb', 'ram_gb', 'color', 'sim_count', 'network'],
};

d('spec-schema options payload (contract)', () => {
  const schema = HAVE_CONTRACTS ? loadContract('spec-schema') : { data: [] };
  const fields = allFields(schema);

  it('has the three categories with fields', () => {
    expect(schema.data.map((c) => c.category).sort()).toEqual(['accessories', 'laptops', 'phones']);
    fields.forEach((f) => { expect(typeof f.key).toBe('string'); expect(typeof f.label).toBe('string'); expect(typeof f.allow_other).toBe('boolean'); });
  });
  it('every select/multiselect field carries options with unique non-empty string values and labels', () => {
    const choices = fields.filter((f) => CHOICE.has(f.type));
    expect(choices.length).toBeGreaterThan(30);
    choices.forEach((f) => {
      expect(f.options.length, `${f.cat}.${f.key} has no options`).toBeGreaterThan(0);
      f.options.forEach((o) => { expect(typeof o.value).toBe('string'); expect(o.value).not.toBe(''); expect(String(o.label).trim()).not.toBe(''); });
      expect(new Set(f.options.map((o) => o.value)).size, `${f.cat}.${f.key} duplicates`).toBe(f.options.length);
    });
  });
  it('fields the form marks as choices are choice-typed and have options', () => {
    Object.entries(MUST_BE_CHOICES).forEach(([cat, keys]) => {
      const c = schema.data.find((x) => x.category === cat);
      keys.forEach((k) => {
        const f = c.fields.find((x) => x.key === k);
        expect(f, `${cat}.${k} missing from schema`).toBeTruthy();
        expect(CHOICE.has(f.type), `${cat}.${k} must be select/multiselect, is ${f.type}`).toBe(true);
        expect(f.options.length, `${cat}.${k} lacks options`).toBeGreaterThan(0);
      });
    });
  });
  it('non-choice fields never carry options', () => {
    fields.filter((f) => !CHOICE.has(f.type)).forEach((f) => expect(f.options, `${f.cat}.${f.key}`).toEqual([]));
  });
});

d('every choice field renders chips, a select or a sheet button, never a text input', () => {
  const schema = HAVE_CONTRACTS ? loadContract('spec-schema') : { data: [] };
  const choices = allFields(schema).filter((f) => CHOICE.has(f.type));
  it.each(choices.map((f) => [`${f.cat}.${f.key} (${f.type}, ${f.options.length})`, f]))('%s', (_n, f) => {
    const { container } = render(<SpecFieldRenderer field={f} specs={{}} onChange={() => {}} />);
    expect(container.querySelector('input:not([type=hidden]), textarea'), 'text input rendered for a choice field').toBeNull();
    const n = f.options.length;
    if (f.type === 'multiselect' || n <= CHIP_MAX) {
      expect(container.querySelectorAll('button[aria-pressed], button[role=radio]').length).toBeGreaterThanOrEqual(n);
    } else if (n <= SELECT_MAX) {
      expect(container.querySelector('select')).toBeTruthy();
      expect(container.querySelectorAll('select option').length).toBeGreaterThanOrEqual(n);
    } else {
      expect(container.querySelector('button[aria-haspopup=dialog]')).toBeTruthy();
    }
  });
});
