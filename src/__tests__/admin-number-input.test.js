import { describe, it, expect } from 'vitest';
import { normalizeNumberInput, parseNumber, toAsciiNumber } from '../pages/admin/productForm/numberInput';
import { validateProduct, EMPTY_FORM } from '../pages/admin/productForm/payload';

describe('numeric input normalisation', () => {
  it('keeps decimals instead of changing magnitude (12.5 is not 125)', () => {
    expect(normalizeNumberInput('12.5')).toBe('12.5');
    expect(normalizeNumberInput('12٫5')).toBe('12.5');
  });
  it('converts Arabic-Indic and Persian digits', () => {
    expect(toAsciiNumber('١٢٣')).toBe('123');
    expect(normalizeNumberInput('۴۵۰')).toBe('450');
  });
  it('drops thousands separators and extra points', () => {
    expect(normalizeNumberInput('1,200')).toBe('1200');
    expect(normalizeNumberInput('١٬٢٠٠')).toBe('1200');
    expect(normalizeNumberInput('1.2.3')).toBe('1.23');
    expect(normalizeNumberInput('12abc', { decimal: false })).toBe('12');
  });
  it('parseNumber flags non-integers when wholeOnly', () => {
    expect(parseNumber('12.5', { wholeOnly: true }).ok).toBe(false);
    expect(parseNumber('١٢', { wholeOnly: true })).toMatchObject({ ok: true, value: 12 });
    expect(parseNumber('').empty).toBe(true);
  });
  it('validation rejects a fractional price with a clear message', () => {
    const f = { ...EMPTY_FORM, name: 'HP ProBook', type: 'laptop', price_aed: '12.5' };
    expect(validateProduct(f, [], {}).price_aed).toContain('بدون كسور');
  });
});

import { rovingNext } from '../components/admin/roving';
describe('roving focus keys', () => {
  it('is RTL-aware and supports Home/End and wrap', () => {
    expect(rovingNext('ArrowRight', 1, 4, true)).toBe(0);
    expect(rovingNext('ArrowRight', 1, 4, false)).toBe(2);
    expect(rovingNext('ArrowLeft', 0, 4, true)).toBe(1);
    expect(rovingNext('ArrowLeft', 0, 4, false)).toBe(3);
    expect(rovingNext('Home', 2, 4, true)).toBe(0);
    expect(rovingNext('End', 0, 4, true)).toBe(3);
    expect(rovingNext('a', 0, 4, true)).toBeNull();
  });
});
