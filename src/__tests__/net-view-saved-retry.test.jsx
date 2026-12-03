/**
 * @vitest-environment jsdom
 *
 * Network line gaps: "view saved" really renders the saved copy and hides the line for the episode (and is
 * absent when the page has no saved copy); the line's retry re-runs the page's own fetch; no standing network
 * wording in the error boundary, splash or home error.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const apiGet = vi.fn();
vi.mock('../api/client', () => ({ api: { get: (...a) => apiGet(...a) }, API_BASE_URL: 'https://api.test/api/v1' }));
vi.mock('../hooks/useAppConfig', () => ({
  useAppConfig: () => ({ config: { whatsapp_number: '', network: undefined }, loaded: true }),
  flagOn: () => true,
}));

import { createNetMonitor } from '../net/monitor.js';
import NetLine from '../net/NetLine.jsx';
import { NetProvider, useViewSaved } from '../net/NetProvider.jsx';
import useStorePage from '../hooks/useStorePage';
import { useCursorList } from '../hooks/useCursorList';
import { STRINGS } from '../strings.g.js';

const HEALTH = 'https://api.test/api/v1/health';

function makeMonitor() {
  const fetchFn = vi.fn((url) => new Promise((resolveFn) => {
    setTimeout(() => resolveFn(url === HEALTH ? { status: 500, ok: false } : { type: 'opaque', status: 0, ok: false }), 50);
  }));
  return createNetMonitor({ fetch: fetchFn, healthUrl: HEALTH, isVisible: () => true, hasInterface: () => true });
}

async function driveServerDown(monitor) {
  await vi.advanceTimersByTimeAsync(5000);
  monitor.requestFailed();
  await vi.advanceTimersByTimeAsync(5000);
}

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01T00:00:00Z')); localStorage.clear(); apiGet.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('monitor: saved copies and the retry broadcast', () => {
  it('viewSaved applies every registered copy once and hides the line for the episode only', async () => {
    const m = makeMonitor();
    const apply = vi.fn();
    m.registerSaved('page:privacy:ar', Date.now() - 60000, apply);
    expect(m.getState().snapshotAt).not.toBeNull();
    await driveServerDown(m);
    expect(m.getState().kind).toBe('server_down');
    expect(m.getState().dismissed).toBe(false);
    expect(m.viewSaved()).toBe(true);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(m.getState().dismissed).toBe(true);
    m.destroy();
  });

  it('without a saved copy viewSaved is a no-op and reports it', async () => {
    const m = makeMonitor();
    await driveServerDown(m);
    expect(m.hasSaved()).toBe(false);
    expect(m.viewSaved()).toBe(false);
    expect(m.getState().dismissed).toBe(false);
    m.destroy();
  });

  it('unregistering clears the age; retryNow notifies subscribers with a rising version', () => {
    const m = makeMonitor();
    const off = m.registerSaved('a', 1000, () => {});
    expect(m.getState().snapshotAt).toBe(1000);
    off();
    expect(m.getState().snapshotAt).toBeNull();
    const seen = [];
    const un = m.onRetry((v) => seen.push(v));
    m.retryNow(); m.retryNow();
    expect(seen).toEqual([1, 2]);
    un();
    m.retryNow();
    expect(seen).toEqual([1, 2]);
    expect(m.getRetryVersion()).toBe(3);
    m.destroy();
  });
});

function Probe({ slug = 'privacy' }) {
  const [state] = useStorePage(slug, 'ar');
  const viewSaved = useViewSaved();
  return (
    <div>
      <NetLine layout="store" onViewSaved={viewSaved} />
      <p data-testid="state">{state.status}{state.status === 'ready' ? (state.cached ? ':cached' : ':fresh') : ''}</p>
    </div>
  );
}

const savedCopy = { slug: 'privacy', title: 'الخصوصية', body: 'نص محفوظ', lang: 'ar', etag: 'W/"x"', cached_at: Date.now() - 3600000 };
const flush = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(0); }); };

describe('view saved on the server_down line', () => {
  it('renders the stored page, hides the line, and the button exists only with a saved copy', async () => {
    localStorage.setItem('wex_page_cache_v1:privacy:ar', JSON.stringify(savedCopy));
    const keys = Object.keys(localStorage);
    expect(keys.length).toBe(1);
    apiGet.mockImplementation(() => new Promise(() => {})); // the page fetch hangs: still loading
    const m = makeMonitor();
    render(<NetProvider monitor={m}><Probe /></NetProvider>);
    await flush();
    expect(screen.getByTestId('state').textContent).toBe('loading');
    await act(async () => { await driveServerDown(m); });
    const btn = screen.getByRole('button', { name: STRINGS['net.viewSaved'] });
    await act(async () => { fireEvent.click(btn); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByTestId('state').textContent).toBe('ready:cached');
    expect(document.querySelector('[data-net-kind]').hidden).toBe(true);
  });

  it('a page with no saved copy offers no view-saved button', async () => {
    apiGet.mockImplementation(() => new Promise(() => {}));
    const m = makeMonitor();
    render(<NetProvider monitor={m}><Probe slug="nothing-stored" /></NetProvider>);
    await flush();
    await act(async () => { await driveServerDown(m); });
    expect(m.getState().kind).toBe('server_down');
    expect(screen.queryByRole('button', { name: STRINGS['net.viewSaved'] })).toBeNull();
    expect(screen.getByRole('button', { name: STRINGS['net.retry'] })).toBeTruthy();
  });
});

describe('the retry action re-runs the page fetch', () => {
  it('useStorePage fetches again after retry when the first fetch failed', async () => {
    apiGet.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 0 }));
    const m = makeMonitor();
    render(<NetProvider monitor={m}><Probe /></NetProvider>);
    await flush();
    expect(screen.getByTestId('state').textContent).toBe('error');
    expect(apiGet).toHaveBeenCalledTimes(1);
    apiGet.mockResolvedValue({ data: { slug: 'privacy', title: 'الخصوصية', body: 'نص', lang: 'ar' } });
    await act(async () => { m.retryNow(); await vi.advanceTimersByTimeAsync(0); });
    await flush();
    expect(apiGet.mock.calls.length).toBeGreaterThan(1);
    expect(screen.getByTestId('state').textContent).toBe('ready:fresh');
  });

  it('a page that already shows fresh data ignores the retry', async () => {
    apiGet.mockResolvedValue({ data: { slug: 'privacy', title: 'الخصوصية', body: 'نص', lang: 'ar' } });
    const m = makeMonitor();
    render(<NetProvider monitor={m}><Probe /></NetProvider>);
    await flush(); await flush();
    expect(screen.getByTestId('state').textContent).toBe('ready:fresh');
    const before = apiGet.mock.calls.length;
    await act(async () => { m.retryNow(); await vi.advanceTimersByTimeAsync(0); });
    expect(apiGet.mock.calls.length).toBe(before);
  });
});

function ListProbe({ fetchPage }) {
  const list = useCursorList(fetchPage, 'k');
  return <p data-testid="list">{list.error ? 'error' : list.loading ? 'loading' : `items:${list.items.length}`}</p>;
}

describe('the retry action re-runs the catalog list fetch', () => {
  it('first page failed -> retry loads it again; shown items are left alone', async () => {
    const fetchPage = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('x'), { status: 0 }))
      .mockResolvedValue({ items: [{ id: 1 }, { id: 2 }], nextCursor: null, hasMore: false });
    const m = makeMonitor();
    render(<NetProvider monitor={m}><ListProbe fetchPage={fetchPage} /></NetProvider>);
    await flush();
    expect(screen.getByTestId('list').textContent).toBe('error');
    await act(async () => { m.retryNow(); await vi.advanceTimersByTimeAsync(0); });
    await flush();
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('list').textContent).toBe('items:2');
    await act(async () => { m.retryNow(); await vi.advanceTimersByTimeAsync(0); });
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });
});

describe('no standing network wording outside src/net', () => {
  const read = (p) => readFileSync(resolve(__dirname, '..', p), 'utf8');
  const NETWORK_WORDS = /اتصال|إنترنت|الشبكة|الخادم|بطيء|offline/;
  it('ErrorBoundary and the splash screen', () => {
    expect(read('components/common/ErrorBoundary.jsx')).not.toMatch(NETWORK_WORDS);
    const splash = read('content/ar.js').match(/splash: \{[\s\S]*?\n {2}\},/)[0];
    expect(splash).not.toMatch(NETWORK_WORDS);
    expect(read('components/common/SplashScreen.jsx').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')).not.toMatch(NETWORK_WORDS);
  });
  it('the home page subscribes to the retry broadcast', () => {
    expect(read('pages/store/HomePage.jsx')).toMatch(/useNetRetry\(/);
  });
  it('the home error state does not claim a connection problem', () => {
    expect(read('pages/store/HomePage.jsx')).not.toContain('تعذّر الاتصال');
  });
});
