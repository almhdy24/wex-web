import { describe, it, expect } from 'vitest';
import { PRODUCT_STATUS_CHIPS, readStatusCounts, chipCount, RESTORE_PAYLOAD, isArchivedProduct } from '../features/products/productStatus';

describe('product status tabs', () => {
  it('reads meta.status_counts and tolerates its absence', () => {
    expect(readStatusCounts({ status_counts: { published: '12', draft: 3, archived: 4 } })).toEqual({ published: 12, draft: 3, archived: 4 });
    expect(readStatusCounts({})).toBeNull();
    expect(readStatusCounts({ status_counts: { published: -1 } })).toEqual({ published: 0, draft: 0, archived: 0 });
  });

  it('chip counts come from status_counts first, then the counts endpoint, else null', () => {
    const sc = { published: 5, draft: 2, archived: 1 };
    const counts = { out_of_stock: 7, needs_review: 0, draft: 99 };
    const by = (v) => PRODUCT_STATUS_CHIPS.find((c) => c.value === v);
    expect(chipCount(by('draft'), sc, counts)).toBe(2);
    expect(chipCount(by('archived'), sc, counts)).toBe(1);
    expect(chipCount(by('out'), sc, counts)).toBe(7);
    expect(chipCount(by('archived'), null, counts)).toBeNull();
    expect(chipCount(by(''), sc, counts)).toBeNull();
  });

  it('has one archived tab and no separate hidden tab', () => {
    expect(PRODUCT_STATUS_CHIPS.some((c) => c.value === 'archived' && c.label === 'مؤرشفة')).toBe(true);
    expect(PRODUCT_STATUS_CHIPS.some((c) => c.value === 'hidden')).toBe(false);
  });

  it('restore payload and archived detection', () => {
    expect(RESTORE_PAYLOAD).toEqual({ status: 'published' });
    expect(isArchivedProduct({ is_draft: 0, is_active: 0 })).toBe(true);
    expect(isArchivedProduct({ is_draft: 1, is_active: 0 })).toBe(false);
    expect(isArchivedProduct({ is_draft: 0, is_active: 1 })).toBe(false);
  });
});
