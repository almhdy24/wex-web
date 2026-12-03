import { resolveNetConfig } from './config.js';
import { probeInternet, checkHealth } from './probe.js';

/**
 * Network state v3 (same rules as the app). One monitor decides which single line the user sees:
 *   null | slow_network | slow_server | no_internet | device_offline | server_down | back_online
 *
 * Evidence comes from three places only:
 *   - sections that stay loading (sectionStart / sectionEnd, wired in Skeleton),
 *   - a failed request of our own at network level (requestFailed; API error answers never count),
 *   - the browser hint (offline / online events): it only means "no network interface".
 * The user's internet is judged by independent probes; our server only by GET /health.
 * Probes run when a condition starts (or while a line is shown, to retry). A healthy page never polls.
 *
 * @typedef {'slow_network'|'slow_server'|'no_internet'|'device_offline'|'server_down'} ProblemKind
 * @typedef {{kind: ProblemKind|'back_online'|null, since: number, snapshotAt: number|null, dismissed?: boolean}} NetState
 */

const PROBLEMS = new Set(['slow_network', 'slow_server', 'no_internet', 'device_offline', 'server_down']);

/** @param {string|null} kind */
export function isProblem(kind) {
  return kind !== null && PROBLEMS.has(kind);
}

/**
 * @param {{fetch?: typeof fetch, healthUrl: string, config?: unknown,
 *   isVisible?: () => boolean, hasInterface?: () => boolean}} opts
 */
export function createNetMonitor(opts) {
  let cfg = resolveNetConfig(opts.config);
  const f = (/** @type {string} */ url, /** @type {RequestInit} */ init) => (opts.fetch || globalThis.fetch)(url, init);
  const isVisible = opts.isVisible || (() => typeof document === 'undefined' || !document.hidden);
  const hasInterface = opts.hasInterface || (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const t0 = Date.now();

  /** @type {NetState} */
  let state = { kind: null, since: 0, snapshotAt: null, dismissed: false };
  /** Saved copies a page can show instead of live data: id -> {at, apply}. snapshotAt follows the newest one. */
  const saved = new Map();
  let noted = null;
  const retryFns = new Set();
  let retryVersion = 0;
  const listeners = new Set();
  const timers = new Set();
  const sections = new Map();
  let destroyed = false;
  let running = false;
  let rechecking = false;
  let lastFlowEnd = 0;
  let attempt = 0;
  let slowTimer = null;
  let retryTimer = null;
  let hideTimer = null;
  let backTimer = null;
  let devTimer = null;
  let failTimer = null;

  function refreshSnapshotAt() {
    const times = [...saved.values()].map((e) => e.at).filter((n) => Number.isFinite(n));
    if (noted !== null && Number.isFinite(noted)) times.push(noted);
    const at = times.length ? Math.max(...times) : null;
    if (at !== state.snapshotAt) setState({ snapshotAt: at });
  }
  const emit = () => listeners.forEach((fn) => fn());
  const setState = (/** @type {Partial<NetState>} */ patch) => { state = { ...state, ...patch }; emit(); };
  const graceLeft = () => Math.max(0, t0 + cfg.grace_first_ms - Date.now());
  const setT = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const clearT = (id) => { if (id !== null) { clearTimeout(id); timers.delete(id); } };
  const sleep = (ms) => new Promise((res) => { setT(res, Math.max(0, ms)); });
  const health = () => checkHealth(f, opts.healthUrl, cfg);
  const probes = () => probeInternet(f, cfg);

  function show(/** @type {ProblemKind} */ kind) {
    if (destroyed || state.kind === kind) return;
    clearT(hideTimer); hideTimer = null;
    clearT(backTimer); backTimer = null;
    const continuing = isProblem(state.kind);
    if (!continuing) attempt = 0;
    setState({ kind, since: continuing ? state.since : Date.now(), dismissed: continuing ? Boolean(state.dismissed) : false });
    scheduleRetry();
  }

  /** Hide on first success, but a shown line stays at least min_display_ms; a long problem leaves a short note. */
  function hide() {
    if (destroyed || !isProblem(state.kind) || hideTimer !== null) return;
    const wait = state.since + cfg.min_display_ms - Date.now();
    if (wait > 0) { hideTimer = setT(() => { hideTimer = null; hide(); }, wait); return; }
    const visibleFor = Date.now() - state.since;
    clearT(retryTimer); retryTimer = null;
    if (visibleFor > cfg.back_online_min_visible_ms) {
      setState({ kind: 'back_online', since: Date.now(), dismissed: false });
      backTimer = setT(() => { backTimer = null; if (state.kind === 'back_online') setState({ kind: null, dismissed: false }); }, cfg.back_online_show_ms);
    } else {
      setState({ kind: null, dismissed: false });
    }
  }

  function scheduleDeviceOffline() {
    if (destroyed || devTimer !== null) return;
    devTimer = setT(() => {
      devTimer = null;
      if (!hasInterface()) show('device_offline');
    }, Math.max(cfg.device_offline_debounce_ms, graceLeft()));
  }

  async function serverCheckTwice(t1, alreadyShown) {
    await sleep(t1 + cfg.fail_retry_gap_ms - Date.now());
    if (destroyed) return;
    const h2 = await health();
    if (destroyed) return;
    if (h2.ok) { if (alreadyShown) hide(); } else show('server_down');
  }

  async function slowFlow() {
    let p = await probes();
    if (destroyed) return;
    if (!p.ok) {
      await sleep(cfg.probe_retry_gap_ms);
      if (destroyed) return;
      p = await probes();
      if (destroyed) return;
      if (!p.ok) { show('slow_network'); return; }
    }
    if (p.rtt > cfg.probe_slow_ms) { show('slow_network'); return; }
    if (p.rtt > cfg.probe_fast_ms) return; // in between: no evidence either way, keep the skeleton
    const t1 = Date.now();
    let slowShown = false;
    const early = setT(() => { slowShown = true; show('slow_server'); }, cfg.health_slow_ms);
    const h = await health();
    clearT(early);
    if (destroyed) return;
    if (h.ok) { if (slowShown) hide(); return; }
    await serverCheckTwice(t1, slowShown);
  }

  async function failFlow() {
    const t1 = Date.now();
    const [p1, h1] = await Promise.all([probes(), health()]);
    if (destroyed || h1.ok) return;
    if (p1.ok) { await serverCheckTwice(t1, false); return; }
    await sleep(cfg.probe_retry_gap_ms);
    if (destroyed) return;
    const p2 = await probes();
    if (destroyed) return;
    await sleep(t1 + cfg.fail_retry_gap_ms - Date.now());
    if (destroyed) return;
    const h2 = await health();
    if (destroyed || h2.ok) return;
    show(p2.ok ? 'server_down' : 'no_internet');
  }

  async function startCondition(flow) {
    if (running || destroyed || isProblem(state.kind)) return;
    if (!hasInterface()) { scheduleDeviceOffline(); return; }
    running = true;
    try { await flow(); } finally { running = false; lastFlowEnd = Date.now(); }
  }

  async function recheck() {
    if (rechecking || destroyed || !isProblem(state.kind)) return;
    if (!hasInterface()) { show('device_offline'); return; }
    rechecking = true;
    try {
      const kind = state.kind;
      const p = await probes();
      if (destroyed) return;
      if (!p.ok) {
        if (kind === 'device_offline' || kind === 'server_down') show('no_internet');
        return;
      }
      const h = await health();
      if (destroyed) return;
      if (!h.ok) { show('server_down'); return; }
      if (kind === 'slow_network' && p.rtt > cfg.probe_slow_ms) return;
      if (kind === 'slow_server' && h.ms > cfg.health_slow_ms) return;
      hide();
    } finally {
      rechecking = false;
    }
  }

  /** Auto retry while a line is shown and the tab is visible: 30 s, then backing off (x2, capped at x4). */
  function scheduleRetry() {
    clearT(retryTimer); retryTimer = null;
    if (destroyed || !isProblem(state.kind) || !isVisible()) return;
    const delay = Math.min(cfg.retry_interval_ms * 2 ** attempt, cfg.retry_interval_ms * 4);
    retryTimer = setT(async () => {
      retryTimer = null;
      attempt += 1;
      await recheck();
      scheduleRetry();
    }, delay);
  }

  function armSlow() {
    clearT(slowTimer);
    slowTimer = setT(() => {
      slowTimer = null;
      if (sections.size > 0) startCondition(slowFlow);
    }, cfg.slow_after_ms);
  }

  const ctl = {
    getState: () => state,
    subscribe(/** @type {() => void} */ fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setConfig(/** @type {unknown} */ remote) { cfg = resolveNetConfig(remote); },
    getConfig: () => cfg,
    sectionStart(/** @type {string} */ id) {
      sections.set(id, Date.now());
      if (sections.size === 1) armSlow();
    },
    sectionEnd(/** @type {string} */ id) {
      sections.delete(id);
      if (sections.size === 0) { clearT(slowTimer); slowTimer = null; }
    },
    /** Our own request died at network level (no HTTP answer). Never call this for API error answers. */
    requestFailed() {
      if (destroyed || running || isProblem(state.kind) || failTimer !== null) return;
      const wait = Math.max(graceLeft(), lastFlowEnd ? lastFlowEnd + cfg.fail_retry_gap_ms - Date.now() : 0);
      if (wait > 0) {
        failTimer = setT(() => { failTimer = null; ctl.requestFailed(); }, wait);
        return;
      }
      startCondition(failFlow);
    },
    /** Browser hint only: 'offline' means no network interface, 'online' means one is back. */
    hint(/** @type {'online'|'offline'} */ type) {
      if (type === 'offline') { scheduleDeviceOffline(); return; }
      clearT(devTimer); devTimer = null;
      if (state.kind === 'device_offline' || state.kind === 'no_internet') ctl.retryNow();
    },
    visibilityChanged() {
      if (!isProblem(state.kind)) return;
      if (isVisible()) { recheck().then(scheduleRetry); } else { clearT(retryTimer); retryTimer = null; }
    },
    retryNow() {
      clearT(retryTimer); retryTimer = null;
      // The line's retry also re-runs the current page's own fetch (pages subscribe with onRetry).
      retryVersion += 1;
      retryFns.forEach((fn) => fn(retryVersion));
      return recheck().then(scheduleRetry);
    },
    getRetryVersion: () => retryVersion,
    /** Pages that fetch their own data subscribe here; returns the unsubscribe function. */
    onRetry(/** @type {(version: number) => void} */ fn) { retryFns.add(fn); return () => { retryFns.delete(fn); }; },
    noteSnapshot(/** @type {number|null} */ at) { noted = at; refreshSnapshotAt(); },
    /**
     * A page that can render a saved copy registers it (id, saved-at time, apply). While registered, the line can
     * offer "view saved" and shows the age. Returns the unregister function.
     */
    registerSaved(/** @type {string} */ id, /** @type {number} */ at, /** @type {() => void} */ apply) {
      saved.set(id, { at, apply });
      refreshSnapshotAt();
      return () => { if (saved.get(id)?.apply === apply) { saved.delete(id); refreshSnapshotAt(); } };
    },
    hasSaved: () => saved.size > 0,
    /** "View saved": every registered page renders its saved copy and the line is hidden for the rest of the episode. */
    viewSaved() {
      if (destroyed || saved.size === 0) return false;
      [...saved.values()].forEach((e) => e.apply());
      setState({ dismissed: true });
      return true;
    },
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      timers.clear();
      listeners.clear();
    },
  };

  if (!hasInterface()) scheduleDeviceOffline();
  return ctl;
}
