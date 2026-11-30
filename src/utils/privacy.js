/**
 * Browser-side personal data, cleared on sign-out and after an account deletion request.
 * Every call is guarded: storage may be blocked.
 */

import { checkoutIdempotency } from './idempotency';

const PERSONAL_KEYS = [
  'wex_checkout_draft_v2',
  'wex_checkout_draft',
  'wex_saved_contact_phone',
  'wex_user',
];

/** Sign-out: drop what identifies the person (draft, saved phone/address, cached profile); the cart stays. */
export function clearPersonalData(local = safe('localStorage'), session = safe('sessionStorage')) {
  checkoutIdempotency.reset();
  PERSONAL_KEYS.forEach((k) => {
    try {
      local?.removeItem(k);
    } catch {
      // storage unavailable
    }
    try {
      session?.removeItem(k);
    } catch {
      // storage unavailable
    }
  });
}

/** Account deletion: nothing of this browser's state is worth keeping. */
export function wipeAllBrowserData(local = safe('localStorage'), session = safe('sessionStorage')) {
  checkoutIdempotency.reset();
  try {
    local?.clear();
  } catch {
    // storage unavailable
  }
  try {
    session?.clear();
  } catch {
    // storage unavailable
  }
}

function safe(name) {
  try {
    return typeof globalThis !== 'undefined' ? globalThis[name] || null : null;
  } catch {
    return null;
  }
}
