// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { PROCESSORS, GRAPHICS, catalogOptions, catalogPatch, catalogSummary } from '../data/laptopCatalog';
import { rememberDefaults, loadDefaults, applyDefaults } from '../pages/admin/productForm/defaultsMemory';
import { buildProductName, nameSpecParts, suggestSku } from '../pages/admin/productForm/formLogic';
import { missingForPublish, EMPTY_FORM } from '../pages/admin/productForm/payload';
import { matchOption } from '../utils/specNormalize';

const fields = [
  { key: 'cpu_brand', type: 'select', options: [{ value: 'intel', label: 'Intel' }, { value: 'amd', label: 'AMD' }] },
  { key: 'cpu_family', type: 'select', options: [{ value: 'i5', label: 'Core i5' }, { value: 'ryzen5', label: 'Ryzen 5' }] },
  { key: 'cpu_gen', type: 'select', options: [{ value: '8', label: 'الجيل 8' }] },
  { key: 'cpu_cores', type: 'number' },
  { key: 'ram_gb', label: 'حجم الرام', type: 'select', required: true, options: [{ value: '8', label: '8 GB' }, { value: '16', label: '16 GB' }] },
  { key: 'storage_gb', type: 'select', options: [{ value: '256', label: '256 GB' }, { value: '1024', label: '1 TB' }] },
  { key: 'color', type: 'select', options: [{ value: 'black', label: 'أسود' }] },
  { key: 'model', label: 'الموديل', type: 'text', required: true },
];

describe('processor and graphics catalog', () => {
  it('has unique models and sane numbers', () => {
    expect(new Set(PROCESSORS.map((p) => p.m)).size).toBe(PROCESSORS.length);
    expect(new Set(GRAPHICS.map((g) => g.m)).size).toBe(GRAPHICS.length);
    PROCESSORS.forEach((p) => { expect(p.cores).toBeGreaterThan(0); expect(['intel', 'amd', 'apple']).toContain(p.brand); });
  });
  it('narrows models by the chosen family, falls back to all when the family is not in the catalog', () => {
    expect(catalogOptions('cpu', { cpu_family: 'i5' }).every((o) => /Core i5/.test(o.label))).toBe(true);
    expect(catalogOptions('cpu', { cpu_family: 'celeron' }).length).toBe(PROCESSORS.length);
    expect(catalogOptions('cpu', { cpu_brand: 'amd' }).every((o) => /Ryzen/.test(o.label))).toBe(true);
  });
  it('fills only what the catalog knows and the schema has', () => {
    expect(catalogPatch('cpu', '8350U', fields)).toEqual({ cpu_brand: 'intel', cpu_family: 'i5', cpu_gen: '8', cpu_cores: 4 });
    expect(catalogPatch('cpu', 'NOPE', fields)).toEqual({});
    expect(catalogSummary('cpu', '8350U')).toBe('4 أنوية · 1.7 GHz');
    expect(catalogPatch('gpu', 'GTX 1650', [{ key: 'gpu_vram_gb', type: 'number' }])).toEqual({ gpu_vram_gb: 4 });
  });
});

describe('defaults memory', () => {
  beforeEach(() => window.localStorage.clear());
  it('remembers choice values per category, never model/serial/private ones', () => {
    rememberDefaults({ type: 'laptop', subcategory: '', condition: 'refurbished', condition_grade: 'A', specs: { ram_gb: '16', color: 'black', model: '440', cpu_model: '8350U' } }, fields);
    const d = loadDefaults('laptop');
    expect(d.specs).toEqual({ ram_gb: '16', color: 'black' });
    expect(d.condition).toBe('refurbished');
    expect(loadDefaults('phone').specs).toEqual({});
  });
  it('applies to empty keys only', () => {
    expect(applyDefaults({ ram_gb: '8' }, { specs: { ram_gb: '16', color: 'black', gone: 'x' } }, fields)).toEqual({ color: 'black' });
  });
  it('survives a broken store', () => {
    window.localStorage.setItem('wex.admin.productDefaults.laptop', '{oops');
    expect(loadDefaults('laptop').specs).toEqual({});
  });
});

describe('name, SKU and missing fields', () => {
  it('builds the name from brand, model and key specs; two-argument form is unchanged', () => {
    expect(buildProductName('hp', 'probook 440 g7')).toBe('HP ProBook 440 G7');
    const parts = nameSpecParts(fields, { cpu_family: 'i5', ram_gb: '16', storage_gb: '1024' });
    expect(parts).toEqual(['i5', '16GB', '1TB']);
    expect(buildProductName('hp', 'probook 440 g7', parts)).toBe('HP ProBook 440 G7 i5 16GB 1TB');
  });
  it('suggests a stable SKU shape', () => {
    expect(suggestSku('HP', '440 G7', new Date(2026, 11, 5), 'A1')).toBe('HP-440G7-2612-A1');
    expect(suggestSku('', '')).toBe('');
  });
  it('lists what a publish still needs, labelled, and nothing for a draft-only gap', () => {
    const miss = missingForPublish({ ...EMPTY_FORM, type: 'laptop', specs: {} }, fields).map((m) => m.label);
    expect(miss).toEqual(expect.arrayContaining(['اسم الجهاز', 'السعر', 'حجم الرام']));
    expect(missingForPublish({ ...EMPTY_FORM, type: 'laptop', name: 'HP 440', price_aed: '900', specs: { ram_gb: '8', model: '440' } }, fields)).toEqual([]);
  });
});

describe('normalization and legacy values (kept)', () => {
  const ram = [{ value: '8', label: '8 GB' }, { value: '16', label: '16 GB' }, { value: '32', label: '32 GB' }];
  it('maps "32GB" and "32 gb" to the canonical option', () => {
    expect(matchOption(ram, '32GB')).toBe('32');
    expect(matchOption(ram, '32 gb')).toBe('32');
    expect(matchOption(ram, '24GB')).toBeNull(); // legacy value stays as typed
  });
});
