/**
 * Idempotency keys for non-repeatable mutations (order creation).
 * The server (POST /orders, Idempotency-Key header) returns the original order
 * when the same key is replayed, so double taps and retries after a timeout
 * never create a second order.
 */

function randomKey() {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  // randomUUID is missing on non-secure origins (e.g. http://192.168.x.x during LAN testing).
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID().replace(/-/g, '');
  }
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`.padEnd(16, '0');
}

/**
 * Returns {signature, key}: reuses `previous.key` while the payload is unchanged.
 */
export function idempotencyKeyFor(payload, previous) {
  const signature = JSON.stringify(payload);
  if (previous && previous.signature === signature && previous.key) {
    return previous;
  }
  return { signature, key: randomKey() };
}

/**
 * One checkout attempt = one key. The session decides when a key may be reused or replaced:
 * - same payload (double tap, retry after a timeout): the same key, so the server returns the first order;
 * - changed payload: a new key (the server rejects a known key with a different body);
 * - 409 IDEMPOTENCY_KEY_REUSED: the key is spent for this cart. No new key is issued until the cart
 *   itself changes, so a stuck double submit can never create a second order from an unchanged cart.
 * Pure state, no storage: the key lives only as long as the checkout page.
 *
 * @param {() => string} [makeKey] injectable for tests
 */
export function createIdempotencySession(makeKey = randomKey) {
  /** @type {{signature: string, key: string}|null} */
  let current = null;
  /** @type {string|null} cart signature that was rejected as reused */
  let blockedCart = null;
  /** The last attempt may have reached the server (timeout, network drop, 5xx): its key must be kept. */
  let ambiguous = false;

  return {
    /**
     * @param {object} payload the exact request body
     * @param {string} cartSignature identifies the cart lines only (ids + quantities)
     * @returns {{blocked: false, key: string, ambiguous: boolean}|{blocked: true, key: null, ambiguous: boolean}}
     */
    begin(payload, cartSignature) {
      if (blockedCart !== null) {
        if (blockedCart === cartSignature) return { blocked: true, key: null, ambiguous };
        blockedCart = null;
        current = null;
        ambiguous = false;
      }
      const signature = JSON.stringify(payload);
      // After an ambiguous failure the first order may already exist: never mint a second key for it.
      if (!current || (current.signature !== signature && !ambiguous)) {
        current = { signature, key: makeKey() };
      }
      return { blocked: false, key: current.key, ambiguous };
    },
    /** Call with the caught error; returns true when it was a reused-key conflict. */
    reportError(error, cartSignature) {
      if (error?.code === 'IDEMPOTENCY_KEY_REUSED') {
        blockedCart = cartSignature;
        ambiguous = false;
        return true;
      }
      const status = error?.status;
      ambiguous = status === 0 || status === 408 || status === 504 || (typeof status === 'number' && status >= 500);
      if (!ambiguous && typeof status === 'number' && status >= 400) current = null; // definitive: the next attempt is new
      return false;
    },
    /** The order exists: the next attempt is a different order. */
    reportSuccess() {
      current = null;
      blockedCart = null;
      ambiguous = false;
    },
    /** Sign-out or a different user: nothing of the previous attempt may carry over. */
    reset() {
      current = null;
      blockedCart = null;
      ambiguous = false;
    },
    isBlocked(cartSignature) {
      return blockedCart !== null && blockedCart === cartSignature;
    },
    isAmbiguous() {
      return ambiguous;
    },
  };
}

/** The checkout page's session: it outlives the page (back navigation keeps the key) but not the user. */
export const checkoutIdempotency = createIdempotencySession();

/** Stable identity of the cart lines (order and duplicates do not matter). */
export function cartSignature(items) {
  return (items || [])
    .map((i) => `${i.id ?? i.product_id}x${i.quantity}`)
    .sort()
    .join('|');
}
