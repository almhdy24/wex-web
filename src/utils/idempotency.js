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

  return {
    /**
     * @param {object} payload the exact request body
     * @param {string} cartSignature identifies the cart lines only (ids + quantities)
     * @returns {{blocked: false, key: string}|{blocked: true, key: null}}
     */
    begin(payload, cartSignature) {
      if (blockedCart !== null) {
        if (blockedCart === cartSignature) return { blocked: true, key: null };
        blockedCart = null;
        current = null;
      }
      const signature = JSON.stringify(payload);
      if (!current || current.signature !== signature) {
        current = { signature, key: makeKey() };
      }
      return { blocked: false, key: current.key };
    },
    /** Call with the caught error; returns true when it was a reused-key conflict. */
    reportError(error, cartSignature) {
      if (error?.code === 'IDEMPOTENCY_KEY_REUSED') {
        blockedCart = cartSignature;
        return true;
      }
      return false;
    },
    /** The order exists: the next attempt is a different order. */
    reportSuccess() {
      current = null;
      blockedCart = null;
    },
    isBlocked(cartSignature) {
      return blockedCart !== null && blockedCart === cartSignature;
    },
  };
}

/** Stable identity of the cart lines (order and duplicates do not matter). */
export function cartSignature(items) {
  return (items || [])
    .map((i) => `${i.id ?? i.product_id}x${i.quantity}`)
    .sort()
    .join('|');
}
