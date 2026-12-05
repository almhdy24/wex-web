import { describe, it, expect } from 'vitest';
import { buildProductPayload, validateProduct, mapApiFieldErrors, classifySaveError, firstErrorKey, productToForm, EMPTY_FORM } from '../pages/admin/productForm/payload';
import { describeApiError } from '../api/errorMapper';

const fields = [
  { key: 'connection', label: 'الاتصال', type: 'multiselect', required: true, options: [{ value: 'bluetooth', label: 'بلوتوث' }] },
  { key: 'imei', label: 'IMEI', type: 'text', is_private: true },
];
const form = { ...EMPTY_FORM, type: 'accessory', subcategory: 'mouse', name: 'Logitech M170', price_aed: '40', specs: { connection: ['bluetooth', 'wired'], imei: '123' } };

describe('buildProductPayload', () => {
  it('sends multiselect arrays, status and no empty optionals on create', () => {
    const p = buildProductPayload(form, { fields, categoryId: '3', status: 'published' });
    expect(p.spec_data.connection).toEqual(['bluetooth', 'wired']);
    expect(p.status).toBe('published');
    expect(p.subcategory).toBe('mouse');
    expect(p.category_id).toBe(3);
    expect(p.sku).toBeUndefined();
    expect(p.compare_at_price).toBeUndefined();
  });
  it('sends nulls to clear values on edit', () => {
    const p = buildProductPayload(form, { fields, editing: true });
    expect(p.sku).toBeNull();
    expect(p.compare_at_price).toBeNull();
    expect(p.status).toBe('draft');
  });
  it('drops subcategory for non accessories', () => {
    expect(buildProductPayload({ ...form, type: 'laptop' }, { fields }).subcategory).toBeUndefined();
  });
});

describe('validation and errors', () => {
  it('draft needs only name and type; publish needs price and required specs', () => {
    expect(validateProduct({ ...EMPTY_FORM, name: 'مسودة', type: 'phone' }, [], { draft: true })).toEqual({});
    const e = validateProduct({ ...form, price_aed: '', specs: {} }, fields);
    expect(e.price_aed).toBeTruthy();
    expect(e['spec_data.connection']).toBeTruthy();
  });
  it('compare-at must exceed price', () => {
    expect(validateProduct({ ...form, compare_at_price: '30' }, fields).compare_at_price).toBeTruthy();
  });
  it('maps API fields and finds the first error in section order, private specs go to extras', () => {
    const m = mapApiFieldErrors({ 'spec_data.connection': ['اختر قيمة'], sku: 'x' });
    expect(m['spec_data.connection']).toBe('اختر قيمة');
    expect(m.sku).toBe('رمز المنتج: عدّل القيمة ثم احفظ');
    expect(firstErrorKey({ sku: 'a', 'spec_data.connection': 'b', type: 'c' })).toBe('type');
    expect(firstErrorKey({ 'spec_data.imei': 'a', 'spec_data.connection': 'b' }, new Set(['imei']))).toBe('spec_data.connection');
  });
  it('classifies SCHEMA_OUTDATED, 409 sku, 422 and 500 keeping the real message and request id', () => {
    const mk = (o) => Object.assign(new Error(o.message), { name: 'ApiError', ...o });
    expect(classifySaveError(mk({ status: 409, code: 'CONFLICT', message: 'رمز المنتج (SKU) مستخدم لمنتج آخر' }), describeApiError).fieldErrors.sku).toContain('SKU');
    expect(classifySaveError(mk({ status: 409, code: 'SCHEMA_OUTDATED', message: 'قاعدة البيانات تحتاج ترقية' }), describeApiError).kind).toBe('schema_outdated');
    expect(classifySaveError(mk({ status: 422, code: 'VALIDATION_FAILED', message: 'بيانات غير صالحة', fields: { name: 'اسم مطلوب' } }), describeApiError).kind).toBe('validation');
    const s = classifySaveError(mk({ status: 500, code: 'SERVER_ERROR', message: 'تعذر الحفظ بسبب خطأ في الخادم', requestId: 'req_1' }), describeApiError);
    expect(s).toMatchObject({ kind: 'server', requestId: 'req_1', message: 'تعذر الحفظ بسبب خطأ في الخادم' });
  });
  it('productToForm reads included_items JSON and resets identity on duplicate', () => {
    const f = productToForm({ name: 'A', type: 'laptop', included_items: '["شاحن"]', sku: 'S1', is_draft: false, is_active: true }, { duplicate: true });
    expect(f.included_items).toEqual(['شاحن']);
    expect(f.sku).toBe('');
    expect(f.status).toBe('draft');
  });
});
