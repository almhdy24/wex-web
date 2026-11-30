/**
 * The order timeline, derived from the real state machine (wex-api docs/LOGIC-AUDIT.md section 1).
 *
 * Happy path:  pending_payment -> payment_review -> confirmed -> (ready_for_pickup | out_for_delivery) -> completed
 * Side exits:  cancelled and expired from any non-terminal status; a rejected proof returns the order from
 *              payment_review to pending_payment (the transfer step shows "rejected" with the reviewer note).
 *
 * Step states: done | current | rejected | expired | cancelled | upcoming.
 * Steps after a cancel/expiry are dropped (they will never happen) and a terminal step is appended.
 */

export const STEP_DONE = 'done';
export const STEP_CURRENT = 'current';
export const STEP_REJECTED = 'rejected';
export const STEP_EXPIRED = 'expired';
export const STEP_CANCELLED = 'cancelled';
export const STEP_UPCOMING = 'upcoming';

const RANK = {
  pending_payment: 1,
  payment_review: 2,
  confirmed: 3,
  ready_for_pickup: 4,
  out_for_delivery: 4,
  completed: 5,
};

const TERMINAL_BAD = ['cancelled', 'expired'];

function lastTime(events, status) {
  const hit = [...(events || [])].reverse().find((e) => e?.to_status === status);
  return hit?.created_at || null;
}

/** Rank the order had reached before it was cancelled or expired (from its events; 1 when unknown). */
function rankBeforeExit(events, exitStatus) {
  const exit = [...(events || [])].reverse().find((e) => e?.to_status === exitStatus);
  const from = exit?.from_status;
  return RANK[from] || 1;
}

/**
 * @param {{status?: string, delivery_type?: string, created_at?: string, timeline?: Array<{from_status?: string, to_status?: string, created_at?: string, note?: string}>,
 *   proofs?: Array<{status?: string, review_note?: string|null}>, payment_proofs?: Array<{status?: string, review_note?: string|null}>}|null|undefined} order
 * @returns {Array<{key: string, label: string, state: string, at: string|null, note: string|null}>}
 */
export function buildOrderTimeline(order) {
  if (!order || !order.status) return [];
  const events = Array.isArray(order.timeline) ? order.timeline : [];
  const isDelivery = order.delivery_type === 'delivery';
  const status = order.status;
  const proofs = order.proofs || order.payment_proofs || [];
  // The API lists proofs newest first.
  const latestProof = proofs[0] || null;

  const fulfilKey = isDelivery ? 'out_for_delivery' : 'ready_for_pickup';
  const steps = [
    { key: 'created', label: 'إنشاء الطلب', rank: 0, at: order.created_at || lastTime(events, 'pending_payment') },
    { key: 'transfer', label: 'إشعار التحويل', rank: 1, at: lastTime(events, 'payment_review') },
    { key: 'review', label: 'مراجعة المحل', rank: 2, at: lastTime(events, 'confirmed') },
    { key: 'confirmed', label: 'تم التأكيد', rank: 3, at: lastTime(events, 'confirmed') },
    { key: fulfilKey, label: isDelivery ? 'خرج للتوصيل' : 'جاهز للاستلام', rank: 4, at: lastTime(events, fulfilKey) },
    { key: 'completed', label: isDelivery ? 'تم التسليم' : 'تم الاستلام', rank: 5, at: lastTime(events, 'completed') },
  ];

  if (TERMINAL_BAD.includes(status)) {
    const reached = rankBeforeExit(events, status);
    const kept = steps.filter((s) => s.rank < reached || s.rank === 0).map((s) => ({
      key: s.key, label: s.label, state: STEP_DONE, at: s.at, note: null,
    }));
    kept.push({
      key: status,
      label: status === 'expired' ? 'منتهي الصلاحية' : 'ملغي',
      state: status === 'expired' ? STEP_EXPIRED : STEP_CANCELLED,
      at: lastTime(events, status),
      note: status === 'cancelled' ? (order.cancelled_reason || null) : 'انتهت مهلة تثبيت السعر.',
    });
    return kept;
  }

  const current = RANK[status] ?? 1;
  return steps.map((s) => {
    let state = STEP_UPCOMING;
    let note = null;
    if (s.rank === 0) state = STEP_DONE;
    else if (status === 'completed') state = STEP_DONE;
    else if (s.rank < current) state = STEP_DONE;
    else if (s.rank === current) state = STEP_CURRENT;

    // A rejected proof sends the order back to pending_payment: the transfer step is where it failed.
    if (s.key === 'transfer' && status === 'pending_payment' && latestProof?.status === 'rejected') {
      state = STEP_REJECTED;
      note = latestProof.review_note || null;
    }
    return { key: s.key, label: s.label, state, at: state === STEP_UPCOMING ? null : s.at, note };
  });
}
