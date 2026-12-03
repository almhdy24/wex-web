/**
 * Entry points for code that is not a component (the API client). Nothing happens until NetProvider
 * registers the monitor, so tests and scripts that never mount it stay free of probes.
 */
/** @type {ReturnType<typeof import('./monitor.js').createNetMonitor>|null} */
let active = null;

export function registerNetMonitor(monitor) { active = monitor; }
export function getNetMonitor() { return active; }

/** The API client calls this for a request that got no HTTP answer at all. */
export function reportRequestFailure() { active?.requestFailed(); }
/** Reader of the saved copy (age chip, view saved). */
export function noteSnapshot(at) { active?.noteSnapshot(at); }
