/**
 * Order status labels. The API sends `status_label` with every order (OrderStateMachine::getStatusLabel, pinned by
 * wex-api docs/contracts/order-statuses.json) and that text wins everywhere. This tiny map is ONLY the fallback for a
 * payload that has no label (old cache, notification, audit row).
 */
export const FALLBACK_STATUS_LABELS = {
  pending_payment: 'في انتظار التحويل البنكي',
  payment_review: 'قيد المراجعة',
  confirmed: 'تم التأكيد',
  ready_for_pickup: 'جاهز للاستلام',
  out_for_delivery: 'خرج للتوصيل',
  completed: 'تم التسليم',
  cancelled: 'ملغي',
  expired: 'منتهي الصلاحية',
};

export const ORDER_STATUS_KEYS_ALL = Object.keys(FALLBACK_STATUS_LABELS);

/** Legacy names older rows use. */
const ALIASES = { delivered: 'completed' };

/** Label for a status string with an optional API label. */
export function statusLabelOf(status, apiLabel) {
  if (typeof apiLabel === 'string' && apiLabel.trim()) return apiLabel;
  const key = ALIASES[status] || status;
  return FALLBACK_STATUS_LABELS[key] || (status ? String(status) : '—');
}

/** Label for an order payload: `status_label` first, the fallback map only when it is missing. */
export function orderStatusLabel(order) {
  return statusLabelOf(order?.status, order?.status_label);
}
