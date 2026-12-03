/**
 * Network state v3: the same table as the app, with fake timers and a fake fetch (no real network).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createNetMonitor } from '../net/monitor.js';
import { resolveNetConfig, NET_DEFAULTS } from '../net/config.js';

const PROBE_A = 'https://connectivitycheck.gstatic.com/generate_204';
const PROBE_B = 'https://www.cloudflare.com/cdn-cgi/trace';
const HEALTH = 'https://api.test/api/v1/health';

/**
 * rules.probe / rules.health: {delay, fail, status}; both are mutable between steps.
 * A pending fake request rejects when its signal aborts (the timeout), like a real fetch.
 */
function makeEnv(rules = {}) {
  const env = {
    rules: { probe: { delay: 100 }, health: { delay: 100, status: 204 }, ...rules },
    calls: [],
    t0: Date.now(),
    visible: true,
    iface: true,
  };
  env.fetch = vi.fn((url, init = {}) => {
    const kind = url === HEALTH ? 'health' : 'probe';
    env.calls.push({ kind, url, at: Date.now() - env.t0, init });
    const rule = env.rules[kind];
    return new Promise((resolve, reject) => {
      const abort = () => reject(new Error('aborted'));
      if (init.signal?.aborted) { abort(); return; }
      init.signal?.addEventListener('abort', abort);
      if (rule.hang) return;
      setTimeout(() => {
        init.signal?.removeEventListener('abort', abort);
        if (rule.fail) reject(new TypeError('Failed to fetch'));
        else resolve(kind === 'health' ? { status: rule.status ?? 204, ok: (rule.status ?? 204) < 300 } : { type: 'opaque', status: 0, ok: false });
      }, rule.delay);
    });
  });
  env.monitor = createNetMonitor({
    fetch: env.fetch,
    healthUrl: HEALTH,
    isVisible: () => env.visible,
    hasInterface: () => env.iface,
  });
  env.timeline = [];
  env.monitor.subscribe(() => env.timeline.push({ at: Date.now() - env.t0, kind: env.monitor.getState().kind }));
  env.at = () => Date.now() - env.t0;
  env.kind = () => env.monitor.getState().kind;
  env.advanceTo = async (ms) => { await vi.advanceTimersByTimeAsync(ms - env.at()); };
  env.count = (k) => env.calls.filter((c) => c.kind === k).length;
  return env;
}

let env;
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01T00:00:00Z')); });
afterEach(() => { env?.monitor.destroy(); env = null; vi.useRealTimers(); });

describe('probes', () => {
  it('two independent probes in parallel: no-cors, no-store, GET; first success wins', async () => {
    env = makeEnv({ probe: { delay: 300 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(12000 + 50);
    const probes = env.calls.filter((c) => c.kind === 'probe');
    expect(probes.map((c) => c.url).sort()).toEqual([PROBE_A, PROBE_B].sort());
    expect(new Set(probes.map((c) => c.at)).size).toBe(1); // parallel
    for (const c of probes) {
      expect(c.init).toMatchObject({ method: 'GET', mode: 'no-cors', cache: 'no-store' });
    }
  });

  it('probe timeout is 4 s (abort)', async () => {
    env = makeEnv({ probe: { hang: true }, health: { status: 500, delay: 10 } });
    env.monitor.requestFailed();
    await env.advanceTo(2999);
    expect(env.calls.length).toBe(0); // grace
    await env.advanceTo(3000 + 3999);
    expect(env.fetch.mock.results.length).toBe(3); // 2 probes + health, first round still pending
    await env.advanceTo(3000 + 4001 + 2001); // after timeout and retry gap the second round starts
    expect(env.count('probe')).toBe(4);
  });
});

describe('thresholds', () => {
  it('defaults when absent or invalid, remote values when valid', () => {
    expect(resolveNetConfig(undefined)).toEqual({ ...NET_DEFAULTS, probes: [...NET_DEFAULTS.probes] });
    expect(resolveNetConfig({ slow_after_ms: -1, probe_slow_ms: 'x', probes: [] }).slow_after_ms).toBe(12000);
    expect(resolveNetConfig({ probes: ['http://insecure'] }).probes).toEqual([...NET_DEFAULTS.probes]);
    const r = resolveNetConfig({ slow_after_ms: 5000, probe_slow_ms: 1000, probes: ['https://p.example/204'] });
    expect(r).toMatchObject({ slow_after_ms: 5000, probe_slow_ms: 1000, health_slow_ms: 3000, retry_interval_ms: 30000 });
    expect(r.probes).toEqual(['https://p.example/204']);
  });

  it('the monitor follows app-config: slow_after_ms and the probe list', async () => {
    env = makeEnv({ probe: { delay: 3000 } });
    env.monitor.setConfig({ slow_after_ms: 5000, probes: ['https://p.example/204'] });
    env.monitor.sectionStart('home');
    await env.advanceTo(4999);
    expect(env.calls.length).toBe(0);
    await env.advanceTo(8100);
    expect(env.calls.map((c) => c.url)).toEqual(['https://p.example/204']);
    expect(env.kind()).toBe('slow_network');
  });
});

describe('evidence table', () => {
  it('11 s of loading: nothing, and no request at all', async () => {
    env = makeEnv();
    env.monitor.sectionStart('home');
    await env.advanceTo(11000);
    expect(env.kind()).toBeNull();
    expect(env.calls.length).toBe(0);
  });

  it('12 s + probe 3 s: slow_network', async () => {
    env = makeEnv({ probe: { delay: 3000 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(14999);
    expect(env.kind()).toBeNull();
    await env.advanceTo(15001);
    expect(env.kind()).toBe('slow_network');
    expect(env.count('health')).toBe(0);
  });

  it('12 s + probe 0.4 s and a fast server: nothing, skeleton stays', async () => {
    env = makeEnv({ probe: { delay: 400 }, health: { delay: 200 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(30000);
    expect(env.kind()).toBeNull();
    expect(env.timeline).toEqual([]);
  });

  it('probe RTT between 1.5 s and 2.5 s is no evidence', async () => {
    env = makeEnv({ probe: { delay: 2000 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(30000);
    expect(env.kind()).toBeNull();
    expect(env.count('health')).toBe(0);
  });

  it('slow_server: probe 0.4 s, /health over 3 s', async () => {
    env = makeEnv({ probe: { delay: 400 }, health: { delay: 4000 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(15399);
    expect(env.kind()).toBeNull();
    await env.advanceTo(15401);
    expect(env.kind()).toBe('slow_server');
  });

  it('a section that finishes before 12 s never starts a probe', async () => {
    env = makeEnv();
    env.monitor.sectionStart('home');
    await env.advanceTo(8000);
    env.monitor.sectionEnd('home');
    await env.advanceTo(60000);
    expect(env.calls.length).toBe(0);
  });

  it('no_internet: request failed, probes failed twice 2 s apart, second /health fails 4 s after the first', async () => {
    env = makeEnv({ probe: { fail: true, delay: 10 }, health: { fail: true, delay: 10 } });
    await env.advanceTo(5000);
    env.monitor.requestFailed();
    await env.advanceTo(9005); // second /health starts at 9000 (4 s after the first) and answers at 9010
    expect(env.kind()).toBeNull();
    await env.advanceTo(9015);
    expect(env.kind()).toBe('no_internet');
    const probeTimes = [...new Set(env.calls.filter((c) => c.kind === 'probe').map((c) => c.at))];
    expect(probeTimes[1] - probeTimes[0]).toBeGreaterThanOrEqual(2000);
    const h = env.calls.filter((c) => c.kind === 'health').map((c) => c.at);
    expect(h[1] - h[0]).toBeGreaterThanOrEqual(4000);
  });

  it('device_offline after a 2 s debounce when there is no interface', async () => {
    env = makeEnv();
    await env.advanceTo(5000);
    env.iface = false;
    env.monitor.hint('offline');
    await env.advanceTo(6999);
    expect(env.kind()).toBeNull();
    await env.advanceTo(7001);
    expect(env.kind()).toBe('device_offline');
    expect(env.calls.length).toBe(0); // no probe without an interface
  });

  it('a blip shorter than the debounce shows nothing', async () => {
    env = makeEnv();
    await env.advanceTo(5000);
    env.iface = false;
    env.monitor.hint('offline');
    await env.advanceTo(6000);
    env.iface = true;
    env.monitor.hint('online');
    await env.advanceTo(20000);
    expect(env.timeline).toEqual([]);
  });

  it('server_down: probe ok, /health fails twice', async () => {
    env = makeEnv({ probe: { delay: 100 }, health: { status: 500, delay: 100 } });
    await env.advanceTo(5000);
    env.monitor.requestFailed();
    await env.advanceTo(8999);
    expect(env.kind()).toBeNull();
    await env.advanceTo(9200);
    expect(env.kind()).toBe('server_down');
    expect(env.count('health')).toBe(2);
  });

  it('a request failure that /health does not confirm shows nothing', async () => {
    env = makeEnv({ probe: { fail: true, delay: 10 }, health: { delay: 10 } });
    await env.advanceTo(5000);
    env.monitor.requestFailed();
    await env.advanceTo(30000);
    expect(env.kind()).toBeNull();
  });

  it('nothing in the first 3 s, even with a failed request', async () => {
    env = makeEnv({ probe: { fail: true, delay: 10 }, health: { fail: true, delay: 10 } });
    env.monitor.requestFailed();
    await env.advanceTo(2999);
    expect(env.calls.length).toBe(0);
    expect(env.kind()).toBeNull();
    await env.advanceTo(7015);
    expect(env.kind()).toBe('no_internet');
  });
});

describe('display rules', () => {
  it('a shown line stays at least 4 s even when the first success is immediate', async () => {
    env = makeEnv();
    await env.advanceTo(5000);
    env.iface = false;
    env.monitor.hint('offline');
    await env.advanceTo(7000);
    expect(env.kind()).toBe('device_offline');
    env.iface = true;
    await env.advanceTo(7500);
    env.monitor.hint('online'); // verified within 200 ms
    await env.advanceTo(10999);
    expect(env.kind()).toBe('device_offline');
    await env.advanceTo(11001);
    expect(env.kind()).toBeNull();
  });

  it('back online note only when the problem was visible for more than 10 s', async () => {
    env = makeEnv();
    await env.advanceTo(5000);
    env.iface = false;
    env.monitor.hint('offline');
    await env.advanceTo(7000);
    env.iface = true;
    await env.advanceTo(16500); // 9.5 s visible, hidden again 0.2 s later: no note
    env.monitor.hint('online');
    await env.advanceTo(17000);
    expect(env.kind()).toBeNull();

    // second case: 10.5 s
    env.iface = false;
    env.monitor.hint('offline');
    await env.advanceTo(20000);
    expect(env.kind()).toBe('device_offline');
    env.iface = true;
    await env.advanceTo(30500);
    env.monitor.hint('online');
    await env.advanceTo(30800);
    expect(env.kind()).toBe('back_online');
    await env.advanceTo(33000);
    expect(env.kind()).toBeNull();
  });

  it('no probe or health calls while healthy: only timers that never fire', async () => {
    env = makeEnv();
    env.monitor.sectionStart('a');
    await env.advanceTo(5000);
    env.monitor.sectionEnd('a');
    await env.advanceTo(10 * 60 * 1000);
    expect(env.calls.length).toBe(0);
  });
});

describe('retry', () => {
  async function downEnv() {
    const e = makeEnv({ probe: { fail: true, delay: 10 }, health: { fail: true, delay: 10 } });
    await e.advanceTo(5000);
    e.monitor.requestFailed();
    await e.advanceTo(9100);
    expect(e.kind()).toBe('no_internet');
    return e;
  }

  it('auto retry every 30 s, backing off, and stops while the tab is hidden', async () => {
    env = await downEnv();
    const probeRounds = () => [...new Set(env.calls.filter((c) => c.kind === 'probe').map((c) => c.at))].length;
    const base = probeRounds(); // failFlow rounds
    await env.advanceTo(9000 + 29900);
    expect(probeRounds()).toBe(base);
    await env.advanceTo(9000 + 30100); // first retry at +30 s
    expect(probeRounds()).toBe(base + 1);
    await env.advanceTo(9000 + 30000 + 59900); // next one after 60 s
    expect(probeRounds()).toBe(base + 1);
    await env.advanceTo(9000 + 30000 + 60100);
    expect(probeRounds()).toBe(base + 2);
    env.visible = false;
    env.monitor.visibilityChanged();
    await env.advanceTo(9000 + 30000 + 60000 + 10 * 60 * 1000);
    expect(probeRounds()).toBe(base + 2); // hidden: stopped
    env.visible = true;
    env.monitor.visibilityChanged(); // back in view: retry at once
    await env.advanceTo(env.at() + 50);
    expect(probeRounds()).toBe(base + 3);
  });

  it('recovery hides the line on the first success', async () => {
    env = await downEnv();
    env.rules.probe = { delay: 100 };
    env.rules.health = { delay: 100, status: 204 };
    await env.advanceTo(9000 + 30500);
    expect(env.kind()).toBe('back_online'); // problem was visible 30 s
    await env.advanceTo(9000 + 30500 + 2100);
    expect(env.kind()).toBeNull();
  });

  it('the retry action recovers without waiting', async () => {
    env = await downEnv();
    env.rules.probe = { delay: 100 };
    env.rules.health = { delay: 100, status: 204 };
    env.monitor.retryNow();
    await env.advanceTo(env.at() + 500);
    expect(env.kind()).toBe('no_internet'); // success, but the line stays 4 s
    await env.advanceTo(13100);
    expect(env.kind()).toBeNull(); // shown 4 s only: no back online note
  });
});

describe('timelines (printed)', () => {
  const show = (title, e) => {
    const lines = e.timeline.map((x) => `${(x.at / 1000).toFixed(1)} s  ${x.kind ?? 'hidden'}`);
    console.log(`TIMELINE ${title}\n  ${lines.join('\n  ')}`);
  };

  it('slow user network', async () => {
    env = makeEnv({ probe: { delay: 3000 } });
    env.monitor.sectionStart('home');
    await env.advanceTo(15100);
    env.rules.probe = { delay: 200 };
    env.rules.health = { delay: 200, status: 204 };
    env.monitor.sectionEnd('home');
    await env.advanceTo(15000 + 30500);
    await env.advanceTo(15000 + 30500 + 2100);
    show('slow user network', env);
    expect(env.timeline.map((x) => x.kind)).toEqual(['slow_network', 'back_online', null]);
  });

  it('no internet', async () => {
    env = makeEnv({ probe: { fail: true, delay: 10 }, health: { fail: true, delay: 10 } });
    await env.advanceTo(5000);
    env.monitor.requestFailed();
    await env.advanceTo(9100);
    env.rules.probe = { delay: 100 };
    env.rules.health = { delay: 100, status: 204 };
    await env.advanceTo(9000 + 30500);
    await env.advanceTo(9000 + 30500 + 2100);
    show('no internet', env);
    expect(env.timeline.map((x) => x.kind)).toEqual(['no_internet', 'back_online', null]);
  });

  it('server down', async () => {
    env = makeEnv({ probe: { delay: 100 }, health: { status: 502, delay: 100 } });
    await env.advanceTo(5000);
    env.monitor.requestFailed();
    await env.advanceTo(9300);
    env.rules.health = { delay: 100, status: 204 };
    await env.advanceTo(9000 + 30500);
    await env.advanceTo(9000 + 30500 + 2100);
    show('server down', env);
    expect(env.timeline.map((x) => x.kind)).toEqual(['server_down', 'back_online', null]);
  });
});
