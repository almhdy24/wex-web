/**
 * @vitest-environment jsdom
 *
 * API errors never decide the network state; only a request without any HTTP answer is evidence.
 * Plus: no other network message or old key may remain in src; checkout and receipt copy.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { apiClient, setMemoryAccessToken } from '../api/client';
import { createNetMonitor } from '../net/monitor.js';
import { registerNetMonitor } from '../net/evidence.js';
import { classifyCheckoutError } from '../utils/checkoutErrors';
import { uploadErrorMessage } from '../utils/orderErrors';
import { STRINGS } from '../strings.g.js';

const SRC = resolve(__dirname, '..');

describe('API errors never change the network state', () => {
  let monitor; let probeCalls; let real;
  beforeEach(() => {
    vi.useFakeTimers();
    setMemoryAccessToken(null);
    probeCalls = [];
    real = vi.fn(() => Promise.resolve({ type: 'opaque', status: 0 }));
    monitor = createNetMonitor({ fetch: (...a) => { probeCalls.push(a[0]); return real(...a); }, healthUrl: 'https://api.test/health' });
    registerNetMonitor(monitor);
  });
  afterEach(() => { registerNetMonitor(null); monitor.destroy(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  const json = (status, body) => ({
    ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body, text: async () => JSON.stringify(body),
  });

  it.each([400, 404, 409, 422, 429, 500, 503])('HTTP %s with a reference id: error only, no probe, no line', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(status, { success: false, error: { code: 'X', message: 'm', request_id: 'r'.repeat(32) } })));
    await vi.advanceTimersByTimeAsync(5000);
    await expect(apiClient('/products')).rejects.toMatchObject({ status });
    await vi.advanceTimersByTimeAsync(60000);
    expect(probeCalls).toEqual([]);
    expect(monitor.getState().kind).toBeNull();
  });

  it('a request with no HTTP answer is evidence: it starts the checks (after the 3 s grace)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await vi.advanceTimersByTimeAsync(5000);
    await expect(apiClient('/products')).rejects.toMatchObject({ status: 0 });
    await vi.advanceTimersByTimeAsync(100);
    expect(probeCalls.length).toBeGreaterThan(0);
  });
});

describe('order and receipt copy', () => {
  it('unknown checkout outcome says the order is being verified and offers no auto resend', () => {
    for (const status of [0, 500, 502]) {
      const c = classifyCheckoutError({ status, message: '', code: 'X' });
      expect(c.message).toBe(STRINGS['order.verifying']);
      expect(c.action).not.toBe('retry');
    }
  });
  it('known outcomes keep their own message', () => {
    expect(classifyCheckoutError({ status: 503, message: '' }).kind).toBe('maintenance');
  });
  it('a failed receipt upload says the image is kept (receipt.failed)', () => {
    expect(uploadErrorMessage({ status: 0 })).toBe(STRINGS['receipt.failed']);
    expect(uploadErrorMessage({ status: 502 })).toBe(STRINGS['receipt.failed']);
    expect(uploadErrorMessage({ status: 413 })).not.toBe(STRINGS['receipt.failed']);
  });
});

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== '__tests__' && name !== 'node_modules') walk(p, out); } else if (/\.(jsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}

describe('no other network message or old key remains in src', () => {
  const files = walk(SRC).filter((f) => !/strings\.g\.js$/.test(f));
  const scan = (re, allow = []) => files
    .filter((f) => !allow.some((a) => relative(SRC, f).startsWith(a)))
    .filter((f) => re.test(readFileSync(f, 'utf8')))
    .map((f) => relative(SRC, f));

  it('no old offline copy, banner or hook', () => {
    expect(scan(/لا يوجد اتصال|عدم الاتصال|انقطع الاتصال بالإنترنت|عاد الاتصال|استعادة الاتصال|OfflineBanner|offlineBanner|useOnline|OfflinePage|offline\.html|common\.offline|err\.offline|offlineTitle|offlineDesc/)).toEqual([]);
  });
  it('only src/net listens to online/offline events (AuthContext re-validates the session, no message)', () => {
    expect(scan(/addEventListener\(\s*['"](online|offline)['"]/, ['net/', 'context/AuthContext.jsx'])).toEqual([]);
  });
  it('navigator.onLine is only read where it is a hint (monitor, focus refresh, push, product form)', () => {
    expect(scan(/navigator\.onLine/, ['net/', 'hooks/useFocusRefresh.js', 'context/PushContext.jsx', 'context/AuthContext.jsx', 'pages/admin/productForm/useProductSave.js'])).toEqual([]);
  });
  it('the service worker has no copy of its own and no offline page', () => {
    const sw = readFileSync(join(SRC, 'sw.js'), 'utf8');
    expect(sw).not.toMatch(/[ء-ي]/);
    expect(sw).not.toMatch(/offline\.html/);
  });
  it('probes and health are fetched only from src/net', () => {
    expect(scan(/generate_204|cdn-cgi\/trace/, ['net/'])).toEqual([]);
  });
});
