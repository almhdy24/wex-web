import { describe, expect, it } from 'vitest';
import { cacheName, currentCacheNames, staleCacheNames } from '../utils/swCaches';
import { IOS_HINT_KEY, hasSeenIosHint, isIosBrowser, markIosHintSeen } from '../utils/installHint';

describe('swCaches', () => {
  it('versions names by build id', () => {
    expect(cacheName('1.0.0-abc', 'catalog-products')).toBe('wex-v1.0.0-abc-catalog-products');
  });

  it('flags old and unversioned wex-* caches only', () => {
    const cur = currentCacheNames('2.0.0-x');
    const existing = [...cur, 'wex-catalog-products', 'wex-v1.0.0-y-product-images', 'workbox-precache-v2-https://a', 'other'];
    expect(staleCacheNames(existing, '2.0.0-x')).toEqual(['wex-catalog-products', 'wex-v1.0.0-y-product-images']);
  });
});

describe('installHint', () => {
  const memory = () => {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  };
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };

  it('is shown once', () => {
    const s = memory();
    expect(hasSeenIosHint(s)).toBe(false);
    markIosHintSeen(s);
    expect(s.getItem(IOS_HINT_KEY)).toBe('1');
    expect(hasSeenIosHint(s)).toBe(true);
  });

  it('survives blocked storage', () => {
    expect(hasSeenIosHint(broken)).toBe(false);
    expect(() => markIosHintSeen(broken)).not.toThrow();
  });

  it('detects iPhone browser but not standalone', () => {
    expect(isIosBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', false)).toBe(true);
    expect(isIosBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', true)).toBe(false);
    expect(isIosBrowser('Mozilla/5.0 (Linux; Android 14)', false)).toBe(false);
  });
});
