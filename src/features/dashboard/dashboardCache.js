/**
 * One GET /admin/dashboard shared by the shell (badge, rate chip) and the dashboard page (A19).
 * In-flight calls are shared and a result younger than `ttlMs` is reused, so opening the app costs one
 * request instead of two (docs/HOSTING-LIMITS.md). `force` bypasses the cache for the refresh button.
 */
export function createDashboardCache(fetcher, { ttlMs = 15000, now = () => Date.now() } = {}) {
  let cached = null; // { at, data }
  let inflight = null;
  return {
    async get({ force = false } = {}) {
      if (!force && cached && now() - cached.at < ttlMs) return cached.data;
      if (inflight) return inflight;
      inflight = fetcher()
        .then((res) => { cached = { at: now(), data: res }; return res; })
        .finally(() => { inflight = null; });
      return inflight;
    },
    reset() { cached = null; inflight = null; },
  };
}
