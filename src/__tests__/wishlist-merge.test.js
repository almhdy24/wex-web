import { describe, it, expect } from 'vitest';
import { planWishlistMerge, WISHLIST_MAX, MERGE_BATCH_MAX } from '../utils/wishlistMerge';

const items = (ids) => ids.map((id) => ({ id }));

describe('planWishlistMerge', () => {
  it('adds only guest items the server does not have, once each', () => {
    const r = planWishlistMerge(items([1, 2]), items([2, '3', 3, 4]));
    expect(r.toAdd.map((p) => p.id)).toEqual(['3', 4]);
    expect(r.merged.map((p) => p.id)).toEqual([1, 2, '3', 4]);
    expect(r.skipped).toBe(0);
  });

  it('is a no-op for an empty guest list or junk entries', () => {
    expect(planWishlistMerge(items([1]), []).toAdd).toEqual([]);
    expect(planWishlistMerge(items([1]), [null, {}, { id: null }]).toAdd).toEqual([]);
  });

  it('caps the number of requests and respects the server limit', () => {
    const guest = items(Array.from({ length: 100 }, (_, i) => i + 1000));
    const r = planWishlistMerge([], guest);
    expect(r.toAdd).toHaveLength(MERGE_BATCH_MAX);
    expect(r.skipped).toBe(100 - MERGE_BATCH_MAX);
    const full = planWishlistMerge(items(Array.from({ length: WISHLIST_MAX - 2 }, (_, i) => i)), guest);
    expect(full.toAdd).toHaveLength(2);
  });
});
