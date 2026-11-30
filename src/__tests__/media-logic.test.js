import { describe, it, expect } from 'vitest';
import {
  toggleSelection, selectionFull, resolveSelected, enqueueFiles, applyUploadResponse, uploadErrorMessage, usageLinesFromError,
  usageSentence, classifyDeleteError, cropLoss, cropWarning, thumbUrl, nextQueued, queueSummary, unusedAssets, mergePage, patchQueue,
} from '../features/media/mediaLogic';
import { addLibraryItems, planImageSync } from '../pages/admin/productForm/imageState';

const file = (name, type = 'image/jpeg') => ({ name, type, size: 1000 });

describe('picker selection', () => {
  it('single replaces and toggles off', () => {
    expect(toggleSelection([], 3, { mode: 'single' })).toEqual([3]);
    expect(toggleSelection([3], 5, { mode: 'single' })).toEqual([5]);
    expect(toggleSelection([5], 5, { mode: 'single' })).toEqual([]);
  });
  it('multi toggles and respects max without mutating', () => {
    const ids = [1, 2];
    expect(toggleSelection(ids, 3, { mode: 'multi', max: 3 })).toEqual([1, 2, 3]);
    expect(toggleSelection(ids, 2, { mode: 'multi', max: 3 })).toEqual([1]);
    expect(toggleSelection(ids, 3, { mode: 'multi', max: 2 })).toBe(ids);
    expect(ids).toEqual([1, 2]);
    expect(selectionFull([1, 2], 'multi', 2)).toBe(true);
    expect(selectionFull([1], 'single', 1)).toBe(false);
  });
  it('resolves selected assets in tap order from everything loaded', () => {
    expect(resolveSelected([2, 1, 9], [{ id: 1 }, { id: 2 }]).map((a) => a.id)).toEqual([2, 1]);
  });
});

describe('upload queue', () => {
  it('queues only images and counts ignored files', () => {
    const r = enqueueFiles([], [file('a.jpg'), file('b.pdf', 'application/pdf'), file('c.png', 'image/png')], 1);
    expect(r.list.map((i) => i.key)).toEqual(['u1', 'u2']);
    expect(r.ignored).toBe(1);
    expect(r.nextSeq).toBe(3);
    expect(nextQueued(r.list).name).toBe('a.jpg');
  });
  it('marks a 200 response with per-file errors as failed', () => {
    const { list } = enqueueFiles([], [file('a.jpg')], 1);
    const out = applyUploadResponse(list, 'u1', { items: [], errors: [{ name: 'a.jpg', message: 'الصورة أكبر من 24 ميغابكسل' }] });
    expect(out[0]).toMatchObject({ status: 'error', error: 'الصورة أكبر من 24 ميغابكسل' });
  });
  it('marks duplicates and successes', () => {
    const { list } = enqueueFiles([], [file('a.jpg'), file('b.jpg')], 1);
    let l = applyUploadResponse(list, 'u1', { items: [{ id: 7, duplicate: true }], errors: [] });
    l = applyUploadResponse(l, 'u2', { items: [{ id: 8, duplicate: false }], errors: [] });
    expect(l.map((i) => i.status)).toEqual(['duplicate', 'done']);
    expect(queueSummary(l)).toMatchObject({ done: 2, failed: 0, active: 0 });
  });
  it('maps storage, size, type, rate and network errors to actionable copy', () => {
    expect(uploadErrorMessage({ status: 422, fields: { storage: ['المساحة ممتلئة'] } })).toBe('المساحة ممتلئة');
    expect(uploadErrorMessage({ status: 413 })).toMatch(/أكبر من المسموح/);
    expect(uploadErrorMessage({ status: 415 })).toMatch(/JPG/);
    expect(uploadErrorMessage({ status: 429, retryAfter: 120 })).toMatch(/2 دقيقة/);
    expect(uploadErrorMessage({ status: 0 })).toMatch(/الاتصال/);
    expect(uploadErrorMessage({ status: 422, fields: { files: 'نوع الملف غير مدعوم' } })).toBe('نوع الملف غير مدعوم');
  });
  it('retry resets an item to queued', () => {
    const { list } = enqueueFiles([], [file('a.jpg')], 1);
    const failed = patchQueue(list, 'u1', { status: 'error', error: 'x' });
    expect(nextQueued(failed)).toBeNull();
    expect(nextQueued(patchQueue(failed, 'u1', { status: 'queued', error: null }))).not.toBeNull();
  });
});

describe('usage 409', () => {
  it('reads usage lines from fields (strings or objects) and data', () => {
    expect(usageLinesFromError({ status: 409, fields: { usage: ['منتج: A', 'عرض ترويجي: B'] } })).toEqual(['منتج: A', 'عرض ترويجي: B']);
    expect(usageLinesFromError({ status: 409, data: { usage: [{ type: 'منتج', label: 'C' }] } })).toEqual(['منتج: C']);
    expect(usageLinesFromError({ status: 409 })).toEqual([]);
  });
  it('builds the sentence with a cap', () => {
    expect(usageSentence(['أ', 'ب'])).toBe('مستخدمة في: أ، ب');
    expect(usageSentence(['1', '2', '3'], 2)).toBe('مستخدمة في: 1، 2 و1 أخرى');
    expect(usageSentence([])).toMatch(/محتوى آخر/);
  });
  it('classifies delete failures', () => {
    expect(classifyDeleteError({ status: 409, fields: { usage: ['منتج: A'] } })).toEqual({ kind: 'in_use', lines: ['منتج: A'] });
    expect(classifyDeleteError({ status: 403, name: 'ApiError', message: 'غير مسموح' }).kind).toBe('error');
  });
});

describe('crop and library helpers', () => {
  it('computes crop loss per ratio', () => {
    expect(cropLoss({ width: 1600, height: 1200 }, 4 / 3)).toBe(0);
    expect(cropLoss({ width: 1000, height: 1000 }, 16 / 9)).toBe(0.44);
    expect(cropWarning({ width: 1000, height: 1000 }, 16 / 9)).toBe(true);
    expect(cropLoss({}, 1)).toBe(0);
  });
  it('picks the smallest variant for tiles', () => {
    expect(thumbUrl({ thumb_url: 't', url: 'u' })).toBe('t');
    expect(thumbUrl({ variants: { w480: 'w' }, url: 'u' })).toBe('w');
    expect(thumbUrl({ url: 'u' })).toBe('u');
  });
  it('finds unused assets and merges pages without duplicates', () => {
    expect(unusedAssets([{ id: 1, in_use: false }, { id: 2, in_use: true }]).map((a) => a.id)).toEqual([1]);
    expect(mergePage([{ id: 1 }], [{ id: 1 }, { id: 2 }]).map((a) => a.id)).toEqual([1, 2]);
  });
});

describe('product form library items', () => {
  it('adds assets once and plans an attach, not an upload', () => {
    let l = addLibraryItems([], [{ id: 5, url: 'u5' }, { id: 6, url: 'u6' }]);
    l = addLibraryItems(l, [{ id: 5, url: 'u5' }]);
    expect(l).toHaveLength(2);
    const plan = planImageSync(l);
    expect(plan.toUpload).toHaveLength(0);
    expect(plan.toAttach.map((i) => i.mediaId)).toEqual([5, 6]);
  });
});

import { enqueueFiles as enq, MAX_QUEUE } from '../features/media/mediaLogic';
describe('upload queue cap (A41)', () => {
  it('accepts at most 50 waiting files and reports the rest', () => {
    const files = Array.from({ length: 60 }, (_, i) => ({ name: `a${i}.jpg`, type: 'image/jpeg', size: 10 }));
    const r = enq([], files, 1);
    expect(r.list).toHaveLength(MAX_QUEUE);
    expect(r.capped).toBe(10);
    const r2 = enq(r.list, [{ name: 'x.jpg', type: 'image/jpeg', size: 1 }], 100);
    expect(r2.capped).toBe(1);
  });
});
