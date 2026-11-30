/**
 * Checkout draft: what the customer typed survives back navigation and reloads of the tab.
 * sessionStorage only (it is cleared when the tab closes), always guarded: storage can be
 * unavailable (private mode, quota) and must never break the page. Cleared on success and sign-out.
 */

export const CHECKOUT_DRAFT_KEY = 'wex_checkout_draft_v2';
export const NOTES_MAX = 500;

/** @typedef {{step: 1|2|3, orderType: 'pickup'|'delivery', zoneId: string, address: string, phone: string, notes: string, couponCode: string}} CheckoutDraft */

/** @returns {CheckoutDraft} */
export function emptyDraft() {
  return { step: 1, orderType: 'pickup', zoneId: '', address: '', phone: '', notes: '', couponCode: '' };
}

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/**
 * Accepts anything that came out of storage and returns a safe draft.
 * @param {unknown} raw
 * @returns {CheckoutDraft}
 */
export function sanitizeDraft(raw) {
  const base = emptyDraft();
  if (!raw || typeof raw !== 'object') return base;
  const r = /** @type {Record<string, unknown>} */ (raw);
  const step = Number(r.step);
  return {
    step: step === 2 || step === 3 ? step : 1,
    orderType: r.orderType === 'delivery' ? 'delivery' : 'pickup',
    zoneId: typeof r.zoneId === 'number' ? String(r.zoneId) : str(r.zoneId, 12),
    address: str(r.address, 500),
    phone: str(r.phone, 20),
    notes: str(r.notes, NOTES_MAX),
    couponCode: str(r.couponCode, 32),
  };
}

function defaultStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

/** @param {Storage|null} [storage] */
export function loadDraft(storage = defaultStorage()) {
  try {
    const text = storage?.getItem(CHECKOUT_DRAFT_KEY);
    return sanitizeDraft(text ? JSON.parse(text) : null);
  } catch {
    return emptyDraft();
  }
}

/**
 * @param {CheckoutDraft} draft
 * @param {Storage|null} [storage]
 * @returns {boolean} whether it was stored
 */
export function saveDraft(draft, storage = defaultStorage()) {
  try {
    if (!storage) return false;
    storage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(sanitizeDraft(draft)));
    return true;
  } catch {
    return false;
  }
}

/** @param {Storage|null} [storage] */
export function clearDraft(storage = defaultStorage()) {
  try {
    storage?.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // storage unavailable
  }
}
