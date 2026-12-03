import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('../api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }, apiClient: vi.fn() }));
import { api } from '../api/client';
import { promotionsApi } from '../api/promotions';
import { adminApi } from '../api/admin';

beforeEach(() => vi.clearAllMocks());

describe('promotions freshness', () => {
  it('refetches listeners when promotions_version from /app-config changes', async () => {
    api.get.mockResolvedValue({ data: [], meta: { promotions_version: '3' } });
    await promotionsApi.list('home_hero');
    const fn = vi.fn();
    const off = promotionsApi.subscribe(fn);
    promotionsApi.noteVersion('3');
    expect(fn).not.toHaveBeenCalled();
    promotionsApi.noteVersion('4');
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    promotionsApi.noteVersion('5');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('admin save, toggle, delete, duplicate notify the storefront cache', async () => {
    const fn = vi.fn();
    promotionsApi.subscribe(fn);
    api.post.mockResolvedValue({}); api.patch.mockResolvedValue({}); api.delete.mockResolvedValue({});
    await adminApi.createPromotion({}); await adminApi.updatePromotion(1, {}); await adminApi.togglePromotion(1);
    await adminApi.duplicatePromotion(1); await adminApi.deletePromotion(1);
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it('the service worker never caches /promotions', () => {
    const sw = readFileSync(resolve(__dirname, '../sw.js'), 'utf8');
    expect(sw).toMatch(/pathname\.startsWith\('\/api\/v1\/promotions'\)[\s\S]{0,200}NetworkOnly/);
  });
});
