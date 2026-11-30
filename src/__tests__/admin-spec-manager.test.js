import { describe, it, expect } from 'vitest';
import { fieldsOfScope, moveId, makeKey, validKey, newFieldPayload, updateFieldPayload, emptyFieldDraft } from '../pages/admin/specManager/specManagerLogic';
import { moveItem, setCover, markDeleted, planImageSync, nudgeFocal } from '../pages/admin/productForm/imageState';
import { getAdminNavGroups } from '../app/adminRoutes';

describe('spec manager logic', () => {
  it('scopes fields to common or a product type and sorts them', () => {
    const rows = [{ id: 1, product_type_id: null, sort: 2 }, { id: 2, product_type_id: 5, sort: 1 }, { id: 3, product_type_id: null, sort: 1 }];
    expect(fieldsOfScope(rows, null).map((f) => f.id)).toEqual([3, 1]);
    expect(fieldsOfScope(rows, 5).map((f) => f.id)).toEqual([2]);
  });
  it('moves ids and refuses edges', () => {
    expect(moveId([1, 2, 3], 2, -1)).toEqual([2, 1, 3]);
    expect(moveId([1, 2, 3], 1, -1)).toBeNull();
  });
  it('builds keys and payloads; key/type are never sent on update', () => {
    expect(makeKey('Battery Life!')).toBe('battery_life');
    expect(validKey('x_other')).toBe(false);
    const d = { ...emptyFieldDraft(), key: 'dpi', type: 'number', label_ar: 'الدقة', required: true, min_value: '200' };
    expect(newFieldPayload(d, 3, 9)).toMatchObject({ category_id: 3, product_type_id: 9, key: 'dpi', required: 1, min_value: 200 });
    const u = updateFieldPayload(d);
    expect(u.key).toBeUndefined();
    expect(u.type).toBeUndefined();
    expect(u.label_ar).toBe('الدقة');
  });
  it('registers the spec manager route in the system nav for admins only', () => {
    const items = (role) => getAdminNavGroups(role).flatMap((g) => g.items).map((i) => i.path);
    expect(items('admin')).toContain('/admin/settings/specs');
    expect(items('staff')).not.toContain('/admin/settings/specs');
  });
});

describe('image state', () => {
  const list = [{ key: 'a', id: 1, status: 'ready' }, { key: 'b', id: 2, status: 'ready', focal_x: 0.5, focal_y: 0.5 }, { key: 'c', file: {}, status: 'queued' }];
  it('reorders and sets cover first', () => {
    expect(moveItem(list, 0, 2).map((i) => i.key)).toEqual(['b', 'c', 'a']);
    expect(setCover(list, 'c').map((i) => i.key)).toEqual(['c', 'a', 'b']);
  });
  it('plans sync: uploads queued, deletes soft-deleted server images, skips deleted order', () => {
    const l = markDeleted(list, 'a');
    const plan = planImageSync(l);
    expect(plan.toDelete.map((i) => i.id)).toEqual([1]);
    expect(plan.toUpload.map((i) => i.key)).toEqual(['c']);
    expect(plan.orderKeys).toEqual(['b', 'c']);
  });
  it('clamps focal nudges to 0..1', () => {
    expect(nudgeFocal({ focal_x: 0.98, focal_y: 0.02 }, 0.05, -0.05)).toMatchObject({ focal_x: 1, focal_y: 0, focalDirty: true });
  });
});

import { carrySpecs, unknownSpecKeys } from '../pages/admin/productForm/specModel';
describe('type change carry-over', () => {
  const nf = [{ key: 'model' }, { key: 'color' }];
  it('keeps shared keys and reports labelled losses', () => {
    const r = carrySpecs({ model: 'X', color: 'black', dpi: 800, dpi_other: '' }, nf, [{ key: 'dpi', label: 'الدقة' }]);
    expect(r.kept).toEqual({ model: 'X', color: 'black' });
    expect(r.dropped).toEqual(['الدقة']);
  });
  it('lists legacy keys the schema does not know', () => {
    expect(unknownSpecKeys(nf, { model: 'X', legacy: 'y', empty: '' })).toEqual(['legacy']);
  });
});
