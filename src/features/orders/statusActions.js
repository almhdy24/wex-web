/**
 * Status -> primary action table of the admin order screen. One row per API order status (Config/Wex.php);
 * a row is null when the status has no primary action (waiting for the customer, or terminal).
 * The API has no separate 'preparing' status: a confirmed order IS the preparing stage (its timeline event is
 * 'قيد التجهيز'), so its primary action is the next real transition, not a fake 'preparing' step.
 * Pure data: orderLogic.getOrderActions turns a row into an action, canTransitionOrder keeps it legal.
 */
export const PRIMARY_ACTION_BY_STATUS = {
  pending_payment: null,
  payment_review: {
    withProof: { kind: 'review', decision: 'approve', label: 'اعتماد التحويل', confirm: 'سيتم تأكيد الطلب وإشعار العميل.' },
    withoutProof: { kind: 'orphan', label: 'إعادة الطلب إلى انتظار التحويل', confirm: 'لا يوجد إشعار تحويل لهذا الطلب.' },
  },
  confirmed: {
    pickup: { kind: 'status', to: 'ready_for_pickup', label: 'جاهز للاستلام', confirm: 'سيتم إشعار العميل بأن الطلب جاهز.' },
    delivery: { kind: 'status', to: 'out_for_delivery', label: 'تسليم للمندوب', needs: ['courier'], confirm: 'سيتم إشعار العميل بخروج الطلب للتوصيل.' },
  },
  ready_for_pickup: { kind: 'status', to: 'completed', label: 'تم التسليم', confirm: 'يُغلق الطلب ولا يمكن إعادة فتحه.' },
  out_for_delivery: { kind: 'status', to: 'completed', label: 'تم التسليم', confirm: 'يُغلق الطلب ولا يمكن إعادة فتحه.' },
  completed: null,
  cancelled: null,
  expired: null,
};

/** The table row for an order: { kind, label, ... } or null. `hasPendingProof` and `delivery` pick the variant. */
export function primaryRow(status, { hasPendingProof = false, delivery = false } = {}) {
  const row = PRIMARY_ACTION_BY_STATUS[status];
  if (!row) return null;
  if (status === 'payment_review') return hasPendingProof ? row.withProof : row.withoutProof;
  if (status === 'confirmed') return delivery ? row.delivery : row.pickup;
  return row;
}
