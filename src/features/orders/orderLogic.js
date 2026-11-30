/**
 * Admin order logic derived from the real state machine (wex-api docs/LOGIC-AUDIT.md section 1).
 * Pure functions only: the UI renders what these return and the API stays the final judge.
 * There is no 'preparing' status in the API (statuses: pending_payment, payment_review, confirmed,
 * ready_for_pickup, out_for_delivery, completed, cancelled, expired), so none is offered.
 */
import { canTransitionOrder, ORDER_STATUS_LABELS } from '../../utils/orderState';
import { buildWhatsAppLink } from '../../utils/shopSettings';

export const REJECT_REASONS = [
  'المبلغ المحوّل لا يطابق إجمالي الطلب.',
  'صورة الإشعار غير واضحة. ارفع صورة أوضح.',
  'رقم العملية غير ظاهر في الإشعار.',
  'التحويل إلى حساب غير حسابات المحل المعروضة.',
  'الإشعار مكرر أو سبق استخدامه.',
];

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

  if (s === 'payment_review') {
    const proof = pendingProof(order);
    if (proof) {
      out.primary = { id: 'review:approve', kind: 'review', decision: 'approve', proofId: proof.id, label: 'اعتماد التحويل', confirm: 'سيتم تأكيد الطلب وإشعار العميل.' };
      out.secondary.push({ id: 'review:reject', kind: 'review', decision: 'reject', proofId: proof.id, label: 'رفض الإشعار', needs: ['reason'], tone: 'danger' });
    } else {
      // The API refuses confirming payment_review without an approved proof, so no 'confirm' is offered.
      out.primary = { id: 'orphan', kind: 'orphan', label: 'إعادة الطلب إلى انتظار التحويل', confirm: 'لا يوجد إشعار تحويل لهذا الطلب.' };
    }
  } else if (s === 'confirmed') {
    out.primary = isDelivery
      ? status('out_for_delivery', 'تسليم للمندوب', { needs: ['courier'], confirm: 'سيتم إشعار العميل بخروج الطلب للتوصيل.' })
      : status('ready_for_pickup', 'جاهز للاستلام', { confirm: 'سيتم إشعار العميل بأن الطلب جاهز.' });
    const direct = status('completed', 'تسليم مباشر', { confirm: 'يُسجَّل الطلب مسلّماً دون خطوة تجهيز.' });
    if (direct) out.secondary.push(direct);
  } else if (s === 'ready_for_pickup') {
    out.primary = status('completed', 'تم التسليم', { confirm: 'يُغلق الطلب ولا يمكن إعادة فتحه.' });
  } else if (s === 'out_for_delivery') {
    out.primary = status('completed', 'تم التسليم', { confirm: 'يُغلق الطلب ولا يمكن إعادة فتحه.' });
  }

  if (s === 'pending_payment') {
    out.secondary.push({ id: 'lock', kind: 'lock', label: 'تمديد تثبيت السعر', needs: ['hours'] });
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
    return [...visible, { key: status, label: ORDER_STATUS_LABELS[status], state: status, at: endAt, note: order.cancelled_reason || null }];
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
  if (order?.status === 'payment_review') add('review', 'قيد المراجعة', `${hello} استلمنا إشعار التحويل لـ${noun(order)} ونراجعه الآن.`);
  if (order?.status === 'pending_payment' || order?.status === 'payment_review') {
    const note = (order.proofs || order.payment_proofs || []).find((p) => p.status === 'rejected')?.review_note;
    if (note) add('rejected', 'سبب رفض الإشعار', `${hello} تعذر قبول إشعار التحويل لـ${noun(order)}. السبب: ${note}`);
  }
  if (order?.status === 'confirmed') add('confirmed', 'تم تأكيد الدفع', `${hello} تم تأكيد الدفع لـ${noun(order)} ونجهّزه الآن.`);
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
