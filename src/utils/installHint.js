// iPhone "Share -> Add to Home Screen" hint: shown once, then never again.
// localStorage can throw (private mode, blocked storage), so every access is guarded.
export const IOS_HINT_KEY = 'wex_ios_install_hint_seen';

export function isIosBrowser(ua, standalone) {
  return /iPhone|iPad|iPod/i.test(ua || '') && !standalone;
}

export function hasSeenIosHint(storage) {
  try {
    return (storage || globalThis.localStorage).getItem(IOS_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIosHintSeen(storage) {
  try {
    (storage || globalThis.localStorage).setItem(IOS_HINT_KEY, '1');
  } catch {
    // storage unavailable: the hint may show again next visit, which is harmless
  }
}
