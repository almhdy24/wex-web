/**
 * Independent probes (the user's internet) and the one server health call.
 * Nothing here goes through the API client: API calls never decide slow / no internet.
 */

/**
 * @param {typeof fetch} fetchFn
 * @param {string} url
 * @param {RequestInit} init
 * @param {number} timeoutMs
 * @param {AbortController} [outer] aborting it cancels this request
 * @returns {Promise<Response|null>} null on error or timeout
 */
async function timedFetch(fetchFn, url, init, timeoutMs, outer) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onOuter = () => ctrl.abort();
  outer?.signal.addEventListener('abort', onOuter);
  try {
    return await fetchFn(url, { ...init, signal: ctrl.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    outer?.signal.removeEventListener('abort', onOuter);
  }
}

/**
 * GET every probe in parallel (no-cors: an opaque response counts as success). First success wins.
 * @param {typeof fetch} fetchFn
 * @param {{probes: string[], probe_timeout_ms: number}} cfg
 * @returns {Promise<{ok: boolean, rtt: number}>} rtt in ms of the winner (or time spent when all failed)
 */
export function probeInternet(fetchFn, cfg) {
  const started = Date.now();
  const outer = new AbortController();
  return new Promise((resolve) => {
    let pending = cfg.probes.length;
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      outer.abort();
      resolve({ ok, rtt: Date.now() - started });
    };
    if (pending === 0) { finish(false); return; }
    for (const url of cfg.probes) {
      timedFetch(fetchFn, url, { method: 'GET', mode: 'no-cors', cache: 'no-store' }, cfg.probe_timeout_ms, outer)
        .then((res) => {
          if (res) finish(true);
          else if (--pending === 0) finish(false);
        });
    }
  });
}

/**
 * GET /health: only a 204 is healthy.
 * @param {typeof fetch} fetchFn
 * @param {string} url
 * @param {{health_timeout_ms: number}} cfg
 * @returns {Promise<{ok: boolean, ms: number}>}
 */
export async function checkHealth(fetchFn, url, cfg) {
  const started = Date.now();
  const res = await timedFetch(fetchFn, url, { method: 'GET', cache: 'no-store' }, cfg.health_timeout_ms);
  return { ok: Boolean(res) && res.status === 204, ms: Date.now() - started };
}
