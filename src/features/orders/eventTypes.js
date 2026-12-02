/**
 * ONE map: order event type (and order status) -> { label, icon, color }.
 * Mirrors wex-api app/Libraries/OrderEventTypes.php (CANONICAL, LEGACY, STATUS_TYPE). The test
 * src/__tests__/order-event-types.test.js parses that file when the sibling repo exists, so adding a type on
 * the API side without a label here fails the test. An unknown type never shows a generic 'unknown' label: it renders the raw
 * type in a neutral chip and logs a console warning.
 * color is a StatusChip variant: success | warning | info | danger | neutral | primary.
 */
import {
  PackagePlus, Lock, TimerReset, FileUp, BadgeCheck, CircleX, PackageCheck, Store, Truck, UserCheck,
  CircleCheck, Ban, TimerOff, RotateCcw, StickyNote, RefreshCw, Clock, Eye, CircleDot,
} from 'lucide-react';
import { FALLBACK_STATUS_LABELS } from '../../utils/orderStatusLabels';

/** Canonical event types, same order as OrderEventTypes::CANONICAL. */
export const ORDER_EVENT_TYPES = [
  'order_created', 'price_locked', 'lock_extended', 'transfer_uploaded', 'transfer_approved', 'transfer_rejected',
  'preparing', 'ready_for_pickup', 'out_for_delivery', 'courier_assigned', 'delivered', 'cancelled', 'expired',
  'order_reset', 'note_added', 'status_changed',
];

/** Stored (legacy) event_type -> canonical type, same as OrderEventTypes::LEGACY. */
export const LEGACY_EVENT_TYPES = {
  order_created: 'order_created',
  order_expired: 'expired',
  status_changed: 'status_changed',
  lock_extended: 'lock_extended',
  internal_note: 'note_added',
  orphan_order_reset: 'order_reset',
  orphan_order_expired: 'expired',
  payment_proof_uploaded: 'transfer_uploaded',
  payment_proof_replaced: 'transfer_uploaded',
  payment_approved: 'transfer_approved',
  payment_proof_approved: 'transfer_approved',
  payment_rejected: 'transfer_rejected',
  order_cancelled: 'cancelled',
  order_completed: 'delivered',
  courier_assigned: 'courier_assigned',
};

/** Every order status the admin knows (API Config/Wex.php) plus the legacy names older rows and fixtures use. */
export const ORDER_STATUS_KEYS = [
  'pending_payment', 'payment_review', 'confirmed', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled', 'expired',
];
export const LEGACY_STATUS_KEYS = ['processing', 'delivered'];

export const EVENT_TYPE_META = {
  order_created: { label: 'طلب جديد', icon: PackagePlus, color: 'primary', text: 'أنشأ العميل الطلب.' },
  price_locked: { label: 'تثبيت السعر', icon: Lock, color: 'info', text: 'ثُبّت سعر الطلب.' },
  lock_extended: { label: 'تمديد التثبيت', icon: TimerReset, color: 'info', text: 'مُدّدت مهلة تثبيت السعر.' },
  transfer_uploaded: { label: 'إشعار تحويل', icon: FileUp, color: 'warning', text: 'رفع العميل إشعار التحويل.' },
  transfer_approved: { label: 'اعتماد التحويل', icon: BadgeCheck, color: 'success', text: 'اعتُمد التحويل وأُكّد الطلب.' },
  transfer_rejected: { label: 'رفض التحويل', icon: CircleX, color: 'danger', text: 'رُفض إشعار التحويل.' },
  preparing: { label: 'قيد التجهيز', icon: PackageCheck, color: 'info', text: 'بدأ تجهيز الطلب.' },
  ready_for_pickup: { label: 'جاهز للاستلام', icon: Store, color: 'info', text: 'الطلب جاهز للاستلام من المحل.' },
  out_for_delivery: { label: 'قيد التوصيل', icon: Truck, color: 'info', text: 'خرج الطلب للتوصيل.' },
  courier_assigned: { label: 'تعيين مندوب', icon: UserCheck, color: 'info', text: 'عُيّن مندوب لتوصيل الطلب.' },
  delivered: { label: 'تم التسليم', icon: CircleCheck, color: 'success', text: 'سُلّم الطلب للعميل.' },
  cancelled: { label: 'ملغي', icon: Ban, color: 'danger', text: 'أُلغي الطلب.' },
  expired: { label: 'انتهت مهلة الطلب', icon: TimerOff, color: 'danger', text: 'انتهت مهلة الطلب دون تحويل.' },
  order_reset: { label: 'إعادة الطلب للانتظار', icon: RotateCcw, color: 'warning', text: 'أُعيد الطلب إلى انتظار التحويل.' },
  note_added: { label: 'ملاحظة داخلية', icon: StickyNote, color: 'neutral', text: 'ملاحظة للفريق.' },
  status_changed: { label: 'تغيير الحالة', icon: RefreshCw, color: 'neutral', text: 'تغيّرت حالة الطلب.' },
};

/** Order status -> chip. Labels come from the one fallback map (orderStatusLabels.js); the API label is applied by the caller. */
export const ORDER_STATUS_META = {
  pending_payment: { label: FALLBACK_STATUS_LABELS.pending_payment, icon: Clock, color: 'warning' },
  payment_review: { label: FALLBACK_STATUS_LABELS.payment_review, icon: Eye, color: 'warning' },
  confirmed: { label: FALLBACK_STATUS_LABELS.confirmed, icon: BadgeCheck, color: 'success' },
  processing: { label: 'قيد التجهيز', icon: PackageCheck, color: 'info' },
  ready_for_pickup: { label: FALLBACK_STATUS_LABELS.ready_for_pickup, icon: Store, color: 'info' },
  out_for_delivery: { label: FALLBACK_STATUS_LABELS.out_for_delivery, icon: Truck, color: 'info' },
  delivered: { label: FALLBACK_STATUS_LABELS.completed, icon: CircleCheck, color: 'success' },
  completed: { label: FALLBACK_STATUS_LABELS.completed, icon: CircleCheck, color: 'success' },
  cancelled: { label: FALLBACK_STATUS_LABELS.cancelled, icon: Ban, color: 'danger' },
  expired: { label: FALLBACK_STATUS_LABELS.expired, icon: TimerOff, color: 'danger' },
};

const warned = new Set();
function warnOnce(kind, key) {
  const id = `${kind}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(`[orders] unknown ${kind} "${key}": showing the raw value; add it to src/features/orders/eventTypes.js`);
}
/** Test hook: forget which unknown values were already warned about. */
export function resetEventTypeWarnings() { warned.clear(); }

const neutral = (raw) => ({ label: String(raw ?? '') || '—', icon: CircleDot, color: 'neutral', unknown: true });

/** Chip for an event: accepts the canonical `type` or a stored legacy name. Unknown -> raw type, neutral, one warning. */
export function eventMeta(type) {
  const key = String(type ?? '');
  const canonical = EVENT_TYPE_META[key] ? key : LEGACY_EVENT_TYPES[key];
  if (canonical && EVENT_TYPE_META[canonical]) return { ...EVENT_TYPE_META[canonical], key: canonical };
  if (key) warnOnce('event type', key);
  return { ...neutral(key), key };
}

/** Chip for an order status. Unknown -> raw status, neutral, one warning. */
export function statusMeta(status) {
  const key = String(status ?? '');
  if (ORDER_STATUS_META[key]) return { ...ORDER_STATUS_META[key], key };
  if (key) warnOnce('order status', key);
  return { ...neutral(key), key };
}
