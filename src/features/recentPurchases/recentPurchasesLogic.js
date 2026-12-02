/** Recent purchases: the switch name (recent_purchases_enabled, alias ticker_enabled) and the anonymised label. */

const OFF = new Set([false, 0, '0', 'false', '']);

/** recent_purchases_enabled wins; the retired ticker_enabled is only a fallback; missing means off. */
export function readRecentPurchasesEnabled(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const v = obj.recent_purchases_enabled !== undefined && obj.recent_purchases_enabled !== null
    ? obj.recent_purchases_enabled
    : obj.ticker_enabled;
  if (v === undefined || v === null) return false;
  return !OFF.has(v) && !OFF.has(String(v).toLowerCase());
}

export function enabledPayload(next) {
  return { recent_purchases_enabled: Boolean(next) };
}

/** The API sends "عميل" or "عميل من {area}". Anything else (a name, a phone) is never shown. */
export function purchaseLabel(item) {
  const l = typeof item?.label === 'string' ? item.label.trim() : '';
  return /^عميل( من .+)?$/.test(l) ? l : 'عميل';
}

export const PRIVACY_NOTE = 'تظهر للعملاء فقط طلبات مؤكدة وبدون أسماء';
