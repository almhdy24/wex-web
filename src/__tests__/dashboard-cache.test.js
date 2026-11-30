import { describe, it, expect, vi } from 'vitest';
import { createDashboardCache } from '../features/dashboard/dashboardCache';

describe('dashboard cache (A19)', () => {
  it('shares one in-flight request and reuses a fresh result', async () => {
    const fetcher = vi.fn(async () => ({ data: 1 }));
    let t = 0;
    const c = createDashboardCache(fetcher, { ttlMs: 1000, now: () => t });
    await Promise.all([c.get(), c.get()]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(1);
    t = 2000;
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(2);
    await c.get({ force: true });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('a failure is not cached', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ data: 2 });
    const c = createDashboardCache(fetcher);
    await expect(c.get()).rejects.toThrow();
    expect((await c.get()).data).toBe(2);
  });
});
