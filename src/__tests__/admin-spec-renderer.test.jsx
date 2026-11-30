import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import SpecFieldRenderer from '../pages/admin/productForm/SpecFieldRenderer';
import { toggleMulti, cleanSpecs, validateSpecs, copyableSpecs, splitFields, isFieldVisible } from '../pages/admin/productForm/specModel';

const conn = {
  key: 'connection', label: 'الاتصال', type: 'multiselect', required: true, allow_other: true,
  options: [{ value: 'bluetooth', label: 'بلوتوث' }, { value: 'wired', label: 'سلكي' }, { value: 'wireless_24', label: 'لاسلكي 2.4GHz' }],
};
const render = (props) => renderToStaticMarkup(<SpecFieldRenderer onChange={() => {}} {...props} />);

describe('SpecFieldRenderer', () => {
  it('renders every multiselect option as an independent pressed toggle', () => {
    const html = render({ field: conn, specs: { connection: ['bluetooth', 'wireless_24'] }, onAddOption: async () => null });
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2); // wired + "other"
    expect(html).toContain('خيار آخر');
  });
  it('marks required fields and shows the error text', () => {
    const html = render({ field: conn, specs: {}, error: 'هذا الحقل مطلوب: الاتصال' });
    expect(html).toContain('aria-hidden="true">*');
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-invalid="true"');
  });
  it('shows the free-text input only when "other" is selected', () => {
    expect(render({ field: conn, specs: { connection: ['bluetooth'] } })).not.toContain('قيمة أخرى');
    expect(render({ field: conn, specs: { connection: ['other'], connection_other: 'USB-C' } })).toContain('قيمة أخرى');
  });
  it('renders a select as a segmented radiogroup and number with unit', () => {
    const sel = { key: 'layout', label: 'اللغة', type: 'select', options: [{ value: 'en', label: 'إنجليزي' }] };
    expect(render({ field: sel, specs: { layout: 'en' } })).toContain('role="radio"');
    const num = { key: 'dpi', label: 'الدقة', type: 'number', unit: 'DPI', min: 200, max: 32000 };
    const html = render({ field: num, specs: { dpi: 800 } });
    expect(html).toContain('DPI');
    expect(html).toContain('inputMode="decimal"');
    expect(html).toContain('value="800"');
  });
  it('shows the normalizer hint only when the schema exposes it', () => {
    const f = { key: 'ram_note', label: 'الرام', type: 'text' };
    expect(render({ field: f })).not.toContain('قيقا');
    expect(render({ field: { ...f, normalizer_hint: 'قيقا -> GB' } })).toContain('قيقا -&gt; GB');
  });
});

describe('specModel', () => {
  it('toggleMulti adds, removes and keeps option order', () => {
    expect(toggleMulti(['wired'], 'bluetooth', ['bluetooth', 'wired'])).toEqual(['bluetooth', 'wired']);
    expect(toggleMulti(['bluetooth', 'wired'], 'wired')).toEqual(['bluetooth']);
  });
  it('cleanSpecs sends arrays and only sends <key>_other when other is chosen', () => {
    const out = cleanSpecs([conn], { connection: ['bluetooth', 'other'], connection_other: ' USB-C ' });
    expect(out).toEqual({ connection: ['bluetooth', 'other'], connection_other: 'USB-C' });
    expect(cleanSpecs([conn], { connection: ['bluetooth'], connection_other: 'x' })).toEqual({ connection: ['bluetooth'] });
    expect(cleanSpecs([conn], { connection: [] })).toEqual({});
  });
  it('validateSpecs enforces required, other text and number range; drafts skip', () => {
    expect(validateSpecs([conn], {})['spec_data.connection']).toBeTruthy();
    expect(validateSpecs([conn], {}, { draft: true })).toEqual({});
    expect(validateSpecs([conn], { connection: ['other'] })['spec_data.connection_other']).toBeTruthy();
    const num = { key: 'dpi', label: 'الدقة', type: 'number', min: 200, max: 32000 };
    expect(validateSpecs([num], { dpi: 5 })['spec_data.dpi']).toBeTruthy();
    expect(validateSpecs([num], { dpi: 800 })).toEqual({});
  });
  it('conditional fields, grouping and copy', () => {
    const gen = { key: 'cpu_gen', label: 'جيل', type: 'select', when: { field: 'cpu_family', in: ['i5'] }, group: 'cpu' };
    expect(isFieldVisible(gen, { cpu_family: 'i7' })).toBe(false);
    expect(isFieldVisible(gen, { cpu_family: 'i5' })).toBe(true);
    const imei = { key: 'imei', label: 'IMEI', type: 'text', is_private: true, group: 'private' };
    const s = splitFields([gen, imei, conn], {});
    expect(s.privateFields).toHaveLength(1);
    expect(s.groups.map((g) => g.key)).toEqual(['cpu', 'extra']);
    expect(copyableSpecs({ cpu_gen: '8', imei: '1', model: 'X', zzz: 1 }, [gen, imei])).toEqual({ cpu_gen: '8' });
  });
});
