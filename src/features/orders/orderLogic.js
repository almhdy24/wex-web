/**
 * Admin order logic derived from the real state machine (wex-api docs/LOGIC-AUDIT.md section 1).
 * Pure functions only: the UI renders what these return and the API stays the final judge.
 * There is no 'preparing' status in the API (statuses: pending_payment, payment_review, confirmed,
 * ready_for_pickup, out_for_delivery, completed, cancelled, expired), so none is offered.
 */
import { canTransitionOrder } from '../../utils/orderState';
import { orderStatusLabel } from '../../utils/orderStatusLabels';
import { buildWhatsAppLink } from '../../utils/shopSettings';
import { primaryRow } from './statusActions';

export const REJECT_REASONS = [
  'المبلغ المحوّل لا يطابق إجمالي الطلب.',
  'صورة الإشعار غير واضحة. ارفع صورة أوضح.',
  'رقم العملية غير ظاهر في الإشعار.',
  'التحويل إلى حساب غير حسابات المحل المعروضة.',
  'الإشعار مكرر أو سبق استخدامه.',
];

/** Reject reasons the API accepts (reason_code); `other` needs free text (max 300). */
export const REJECT_REASON_CODES = [
  { code: 'unclear_receipt', label: 'الإشعار غير واضح' },
  { code: 'amount_mismatch', label: 'المبلغ غير مطابق' },
  { code: 'wrong_account', label: 'حساب غير صحيح' },
  { code: 'duplicate_receipt', label: 'إشعار مكرر' },
  { code: 'other', label: 'سبب آخر' },
];
export const REJECT_TEXT_MAX = 300;

/** Body for the proof review route when rejecting, plus the inline errors the form can show before the request. */
export function validateReject({ code, text }) {
  const errors = {};
  const t = String(text || '').trim();
  if (!REJECT_REASON_CODES.some((r) => r.code === code)) errors.reason_code = 'اختر سبب الرفض.';
  if (code === 'other' && !t) errors.reason_text = 'اكتب سبب الرفض.';
  if (t.length > REJECT_TEXT_MAX) errors.reason_text = `الحد الأقصى ${REJECT_TEXT_MAX} حرفاً.`;
  return errors;
}

export const CANCEL_REASONS = [
  'بطلب من العميل.',
  'الجهاز غير متوفر حالياً.',
  'تعذر التواصل مع العميل.',
  'لم يكتمل التحويل البنكي.',
];

const pendingProof = (order) => (order?.proofs || order?.payment_proofs || []).find((p) => p.status === 'pending') || null;

/**
 * Next actions the staff may take, derived from status, delivery type and proofs.
 * kind: 'review' (proof approve/reject), 'status' (PATCH status), 'lock' (extend), 'orphan' (reset).
 * Every action needs a confirm sheet; `needs` lists the inputs the sheet must collect.
 */
export function getOrderActions(order) {
  const out = { primary: null, secondary: [], danger: null };
  if (!order || !order.status) return out;
  const s = order.status;
  const isDelivery = order.delivery_type === 'delivery';
  const status = (to, label, extra = {}) => (canTransitionOrder(s, to) ? { id: `status:${to}`, kind: 'status', to, label, ...extra } : null);

  const proof = pendingProof(s === 'payment_review' ? order : null);
  const row = primaryRow(s, { hasPendingProof: Boolean(proof), delivery: isDelivery });
  if (row?.kind === 'review') {
    out.primary = { id: 'review:approve', ...row, proofId: proof.id };
    out.secondary.push({ id: 'review:reject', kind: 'review', decision: 'reject', proofId: proof.id, label: 'رفض التحويل', needs: ['reason'], tone: 'danger' });
  } else if (row?.kind === 'orphan') {
    // The API refuses confirming payment_review without an approved proof, so no 'confirm' is offered.
    out.primary = { id: 'orphan', ...row };
  } else if (row?.kind === 'status') {
    const { to, label, ...extra } = row;
    delete extra.kind;
    out.primary = status(to, label, extra);
  }
  if (s === 'confirmed') {
    const direct = status('completed', 'تسليم مباشر', { confirm: 'يُسجَّل الطلب مسلّماً دون خطوة تجهيز.' });
    if (direct) out.secondary.push(direct);
  }

  if (s === 'pending_payment') {
    out.secondary.push({ id: 'lock', kind: 'lock', label: 'تمديد التثبيت', needs: ['hours'] });
  }
  const cancel = status('cancelled', 'إلغاء الطلب', { needs: ['reason'], tone: 'danger', confirm: 'يعود المخزون وتُحرَّر القسيمة. لا يمكن التراجع.' });
  if (cancel) out.danger = cancel;
  return out;
}

/** A decision on a receipt exists only for a pending proof of a payment_review order (A02). */
export function isProofReviewable(order, proof) {
  return Boolean(proof) && proof.status === 'pending' && order?.status === 'payment_review';
}

export const LOCK_HOURS_MIN = 1;
export const LOCK_HOURS_MAX = 72; // API: 1 to 72 hours

export function validateLockHours(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < LOCK_HOURS_MIN || n > LOCK_HOURS_MAX) return `أدخل عدداً صحيحاً بين ${LOCK_HOURS_MIN} و${LOCK_HOURS_MAX}.`;
  return '';
}

/** Validates the inputs an action's confirm sheet collects; returns { field: message }. */
export function validateActionInput(action, input = {}) {
  const e = {};
  if (action?.needs?.includes('reason') && !String(input.reason || '').trim()) e.reason = 'اكتب السبب أو اختر أحد الأسباب الجاهزة.';
  if (action?.needs?.includes('courier') && !String(input.courierName || '').trim()) e.courierName = 'أدخل اسم المندوب.';
  if (action?.needs?.includes('hours')) {
    const m = validateLockHours(input.hours);
    if (m) e.hours = m;
  }
  return e;
}

/** Body for PATCH /admin/orders/{no}/status. Empty optional fields are left out. */
export function statusPayload(action, input = {}) {
  const p = { status: action.to };
  if (input.reason?.trim()) p.note = input.reason.trim();
  if (input.courierName?.trim()) p.courier_name = input.courierName.trim();
  if (input.courierPhone?.trim()) p.courier_phone = input.courierPhone.trim();
  return p;
}

// ---- Honest timeline -------------------------------------------------------------------------

const PATH_PICKUP = ['pending_payment', 'payment_review', 'confirmed', 'ready_for_pickup', 'completed'];
const PATH_DELIVERY = ['pending_payment', 'payment_review', 'confirmed', 'out_for_delivery', 'completed'];

const STEP_LABELS = {
  pending_payment: 'تم إنشاء الطلب',
  payment_review: 'استلام إشعار التحويل',
  confirmed: 'تأكيد الدفع',
  ready_for_pickup: 'جاهز للاستلام',
  out_for_delivery: 'خرج للتوصيل',
  completed: 'تم التسليم',
};

const eventsOf = (order) => (order?.timeline || []).map((e) => ({ from: e.from_status || null, to: e.to_status || null, at: e.created_at || null, type: e.event_type || e.type || '' }));

/**
 * Steps of the order's real path, each with a state:
 *  done | current | upcoming | rejected (latest proof rejected, customer must upload again)
 *  | cancelled | expired (terminal step appended where the path stopped).
 * Built from the status plus the recorded events so a cancelled order never shows steps it never reached.
 */
export function buildOrderTimeline(order) {
  if (!order || !order.status) return [];
  const path = order.delivery_type === 'delivery' ? PATH_DELIVERY : PATH_PICKUP;
  const ev = eventsOf(order);
  const at = (key) => ev.find((e) => e.to === key)?.at || (key === 'pending_payment' ? order.created_at || null : null);
  const status = order.status;
  const terminalBad = status === 'cancelled' || status === 'expired';

  let reached;
  if (terminalBad) {
    // Highest path step ever visited before the order ended.
    const visited = ev.flatMap((e) => [e.from, e.to]).filter(Boolean).map((k) => path.indexOf(k)).filter((i) => i >= 0);
    reached = visited.length ? Math.max(...visited) : 0;
  } else {
    reached = Math.max(0, path.indexOf(status));
  }

  const proofs = order.proofs || order.payment_proofs || [];
  const lastProof = proofs.reduce((best, p) => (!best || Number(p.id) > Number(best.id) ? p : best), null);
  const rejectedWaiting = status === 'pending_payment' && lastProof?.status === 'rejected';

  const steps = path.map((key, i) => {
    let state = 'upcoming';
    if (terminalBad) state = i <= reached ? 'done' : 'upcoming';
    else if (status === 'completed') state = 'done';
    else if (i < reached) state = 'done';
    else if (i === reached) state = 'current';
    if (rejectedWaiting && key === 'payment_review') state = 'rejected';
    return { key, label: STEP_LABELS[key], state, at: at(key) };
  });

  if (terminalBad) {
    const endAt = ev.find((e) => e.to === status)?.at || order.updated_at || null;
    const visible = steps.filter((st) => st.state === 'done');
    return [...visible, { key: status, label: orderStatusLabel({ status, status_label: order.status_label }), state: status, at: endAt, note: order.cancelled_reason || null }];
  }
  return steps;
}

// ---- WhatsApp templates -----------------------------------------------------------------------

const firstName = (order) => String(order?.customer?.name || order?.customer_name || '').trim();
const noun = (order) => `طلبك رقم ${order?.order_number || ''}`.trim();

/** Ready-made Arabic messages (no emoji, no facts beyond the order). */
export function whatsappTemplates(order, ctx = {}) {
  const name = firstName(order);
  const hello = name ? `مرحباً ${name}،` : 'مرحباً،';
  const shop = ctx.shopName ? ` من ${ctx.shopName}` : '';
  const t = [];
  const add = (id, label, text) => t.push({ id, label, text });
  add('hello', 'رسالة عامة', `${hello} معك فريق المتجر${shop} بخصوص ${noun(order)}.`);
  if (order?.status === 'pending_payment') {
    add('remind', 'تذكير بالتحويل', `${hello} ${noun(order)} بانتظار إشعار التحويل البنكي. ارفع الإشعار من صفحة الطلب قبل انتهاء تثبيت السعر.`);
  }
  if (order?.status === 'payment_review') add('review', 'قيد المراجعة', `${hello} استلمنا إشعار التحويل ل${noun(order)} ونراجعه الآن.`);
  if (order?.status === 'pending_payment' || order?.status === 'payment_review') {
    const note = (order.proofs || order.payment_proofs || []).find((p) => p.status === 'rejected')?.review_note;
    if (note) add('rejected', 'سبب رفض الإشعار', `${hello} تعذر قبول إشعار التحويل ل${noun(order)}. السبب: ${note}`);
  }
  if (order?.status === 'confirmed') add('confirmed', 'تم تأكيد الدفع', `${hello} تم تأكيد الدفع ل${noun(order)} ونجهّزه الآن.`);
  if (order?.status === 'ready_for_pickup') add('ready', 'جاهز للاستلام', `${hello} ${noun(order)} جاهز للاستلام من المحل.`);
  if (order?.status === 'out_for_delivery') {
    const c = order.courier_name ? ` المندوب: ${order.courier_name}${order.courier_phone ? ` (${order.courier_phone})` : ''}.` : '';
    add('delivery', 'خرج للتوصيل', `${hello} ${noun(order)} خرج للتوصيل.${c}`);
  }
  if (order?.status === 'completed') add('thanks', 'شكر بعد التسليم', `${hello} شكراً لتسوقك معنا. تم تسليم ${noun(order)}.`);
  if (order?.status === 'cancelled' && order.cancelled_reason) add('cancelled', 'سبب الإلغاء', `${hello} تم إلغاء ${noun(order)}. السبب: ${order.cancelled_reason}`);
  return t;
}

export function whatsappHref(order, text) {
  const phone = order?.customer?.phone || order?.customer_phone || order?.delivery_phone;
  return buildWhatsAppLink(phone, text);
}

// ---- List helpers -------------------------------------------------------------------------------

/** Client-side name match on the loaded page (the API searches order number and phone only). */
export function matchesName(order, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return true;
  return String(order?.customer_name || order?.customer?.name || '').toLowerCase().includes(needle);
}

/** Query kinds: digits/plus => phone or order number (server), else a name (client on the page). */
export function splitSearch(q) {
  const v = String(q || '').trim();
  if (!v) return { server: '', name: '' };
  return /^[\d+\-\s]+$|^WEX-/i.test(v) ? { server: v, name: '' } : { server: '', name: v };
}

export function dateRangeFor(preset, now = Date.now()) {
  if (preset === 'today') return { fromMs: startOfKhartoumDay(now), toMs: Infinity };
  if (preset === '7d') return { fromMs: startOfKhartoumDay(now) - 6 * 86400000, toMs: Infinity };
  if (preset === '30d') return { fromMs: startOfKhartoumDay(now) - 29 * 86400000, toMs: Infinity };
  return null;
}

function startOfKhartoumDay(now) {
  const off = 2 * 3600000; // Africa/Khartoum is UTC+2 all year
  return Math.floor((now + off) / 86400000) * 86400000 - off;
}

export function inRange(order, range) {
  if (!range) return true;
  const t = new Date(order?.created_at).getTime();
  return !Number.isNaN(t) && t >= range.fromMs && t <= range.toMs;
}
