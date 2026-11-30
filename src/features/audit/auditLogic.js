/**
 * Audit log presentation. Action and entity names are the ones wex-api actually writes
 * (OrderService, PaymentProofService, ProductAdminController, SettingService, UserAdminController, ...).
 */
import { ORDER_STATUS_LABELS } from '../../utils/orderState';

export const ENTITY_OPTIONS = [
  { value: 'order', label: 'الطلبات والتحويلات' },
  { value: 'product', label: 'الأجهزة والمخزون والأسعار' },
  { value: 'exchange_rates', label: 'سعر الصرف' },
  { value: 'settings', label: 'إعدادات المتجر' },
  { value: 'users', label: 'المستخدمون والصلاحيات' },
  { value: 'coupon', label: 'قسائم الخصم' },
  { value: 'media', label: 'المكتبة' },
  { value: 'email', label: 'البريد' },
  { value: 'brand', label: 'الماركات' },
  { value: 'category', label: 'الفئات' },
];

/** What staff most often ask: who changed a price, a status, a stock level. */
export const ACTION_OPTIONS = [
  { value: 'order_status_changed', label: 'تغيير حالة طلب' },
  { value: 'payment_proof_approved', label: 'اعتماد إشعار تحويل' },
  { value: 'payment_proof_rejected', label: 'رفض إشعار تحويل' },
  { value: 'product_updated', label: 'تعديل جهاز (يشمل السعر)' },
  { value: 'product_stock_updated', label: 'تعديل المخزون' },
  { value: 'product_deleted', label: 'أرشفة جهاز' },
  { value: 'rate_updated', label: 'تغيير سعر الصرف' },
  { value: 'update_settings', label: 'تغيير الإعدادات' },
  { value: 'change_user_role', label: 'تغيير صلاحية مستخدم' },
  { value: 'change_user_status', label: 'تفعيل أو تعطيل حساب' },
  { value: 'coupon_create', label: 'إنشاء قسيمة' },
  { value: 'coupon_update', label: 'تعديل قسيمة' },
  { value: 'coupon_delete', label: 'حذف قسيمة' },
  { value: 'order_lock_extended', label: 'تمديد تثبيت السعر' },
  { value: 'product_created', label: 'إضافة جهاز' },
  { value: 'media_deleted', label: 'حذف صورة' },
  // Groups: the API takes a comma list and a trailing * as a prefix (max 10 items).
  { value: 'email_*', label: 'رسائل البريد' },
  { value: 'reviewer_*', label: 'حساب المراجعة (دخول)' },
  { value: 'media_*', label: 'المكتبة (كل العمليات)' },
  { value: 'coupon_*', label: 'القسائم (كل العمليات)' },
  { value: 'orders_exported,products_exported', label: 'تصدير ملفات CSV' },
];

const LABELS = {
  order_lock_extended: 'تمديد تثبيت السعر',
  order_orphan_reset: 'إعادة طلب إلى انتظار التحويل',
  product_created: 'إضافة جهاز',
  product_restored: 'استعادة جهاز',
  product_accessory_linked: 'ربط ملحق',
  product_accessory_unlinked: 'فك ربط ملحق',
  media_uploaded: 'رفع صورة', media_updated: 'تعديل صورة', media_deleted: 'حذف صورة', media_restored: 'استعادة صورة',
  email_test: 'رسالة بريد تجريبية',
  reviewer_login: 'دخول حساب المراجعة', reviewer_login_failed: 'محاولة دخول فاشلة لحساب المراجعة',
  account_purged: 'حذف نهائي لحساب',
  orders_exported: 'تصدير طلبات', products_exported: 'تصدير أجهزة',
};
const FIELD_LABELS = {
  price_aed: 'السعر (د.إ)', stock_quantity: 'المخزون', is_active: 'العرض', name: 'الاسم', condition: 'الحالة', compare_at_price: 'السعر قبل الخصم',
  is_featured: 'التمييز', is_draft: 'المسودة', description: 'الوصف', category_id: 'الفئة', brand_id: 'الماركة',
};

const status = (s) => ORDER_STATUS_LABELS[s] || s || '';
const fmt = (v) => (v === null || v === undefined || v === '' ? 'فارغ' : typeof v === 'boolean' ? (v ? 'نعم' : 'لا') : String(v));

export function parseDetails(log) {
  const d = log?.details;
  if (!d) return {};
  if (typeof d === 'object') return d;
  try { return JSON.parse(d) || {}; } catch { return {}; }
}

export function actorName(log) {
  return log?.user?.name || log?.user_name || (log?.user?.email ? log.user.email.split('@')[0] : '') || 'النظام';
}

function changeList(changes) {
  const keys = Object.keys(changes || {});
  if (keys.length === 0) return '';
  const known = keys.filter((k) => FIELD_LABELS[k]).slice(0, 3).map((k) => `${FIELD_LABELS[k]} من ${fmt(changes[k]?.from)} إلى ${fmt(changes[k]?.to)}`);
  const rest = keys.length - known.length;
  return [...known, rest > 0 ? `و${rest} حقول أخرى` : ''].filter(Boolean).join('، ');
}

/** One readable Arabic sentence per entry; unknown actions fall back to a neutral phrase (never raw JSON). */
export function formatAuditSentence(log) {
  if (!log) return '';
  const a = actorName(log);
  const d = parseDetails(log);
  const id = log.entity_id ? `#${log.entity_id}` : '';
  switch (log.action) {
    case 'order_status_changed':
      return `${a} غيّر حالة الطلب ${d.order_number || id} من «${status(d.from)}» إلى «${status(d.to)}»${d.note ? `. السبب: ${d.note}` : ''}`;
    case 'payment_proof_approved':
      return `${a} اعتمد إشعار التحويل للطلب ${d.order_number || id}`;
    case 'payment_proof_rejected':
      return `${a} رفض إشعار التحويل للطلب ${d.order_number || id}${d.note ? `. السبب: ${d.note}` : ''}`;
    case 'order_lock_extended':
      return `${a} مدّد تثبيت السعر للطلب ${d.order_number || id}`;
    case 'order_orphan_reset':
      return `${a} أعاد الطلب ${d.order_number || id} إلى انتظار التحويل`;
    case 'product_stock_updated':
      return `${a} غيّر مخزون الجهاز ${id} من ${fmt(d.from)} إلى ${fmt(d.to)}`;
    case 'product_updated': {
      const c = changeList(d.changes);
      return `${a} عدّل الجهاز ${id}${c ? `: ${c}` : ''}`;
    }
    case 'product_created': return `${a} أضاف الجهاز ${id}`;
    case 'product_deleted': return `${a} أرشف الجهاز ${id}`;
    case 'product_restored': return `${a} استعاد الجهاز ${id}`;
    case 'rate_updated':
      return `${a} غيّر سعر الصرف من ${fmt(d.old_rate_sdg)} إلى ${fmt(d.new_rate_sdg)} ج.س`;
    case 'update_settings': {
      const keys = Object.keys(d.new || {});
      return `${a} غيّر إعدادات المتجر${keys.length ? ` (${keys.length} إعداد)` : ''}`;
    }
    case 'change_user_role': return `${a} غيّر صلاحية المستخدم ${id} إلى «${d.new_role === 'admin' ? 'مدير' : d.new_role === 'staff' ? 'موظف' : 'عميل'}»`;
    case 'change_user_status': return `${a} ${d.new_is_active ? 'فعّل' : 'عطّل'} الحساب ${id}`;
    case 'orders_exported': return `${a} صدّر ملف طلبات${Number.isFinite(Number(d.row_count)) ? ` (${d.row_count} صفاً)` : ''}`;
    case 'products_exported': return `${a} صدّر ملف أجهزة${Number.isFinite(Number(d.row_count)) ? ` (${d.row_count} صفاً)` : ''}`;
    case 'coupon_create': return `${a} أنشأ القسيمة ${d.code || id}`;
    case 'coupon_update': return `${a} عدّل القسيمة ${id}`;
    case 'coupon_delete': return `${a} حذف القسيمة ${d.code || id}`;
    default:
      return `${a}: ${LABELS[log.action] || 'إجراء إداري'} ${id}`.trim();
  }
}

export function actionLabel(action) {
  return ACTION_OPTIONS.find((o) => o.value === action)?.label || LABELS[action] || 'إجراء إداري';
}

export function auditTone(action = '') {
  if (/delete|reject|failed|purged/.test(action)) return 'danger';
  if (/create|approve|restore|upload/.test(action)) return 'success';
  if (/update|status|change|extend|reset/.test(action)) return 'info';
  return 'neutral';
}

const SECRET_KEY = /(secret|code|token|password|key|hash)/i;
// The API already masks to the last 4 digits; masking again would eat one more digit.
const ALREADY_MASKED = /^[*•xX]+\d{0,4}$/;
const BANK_KEY = /bank_account_number|account_number|iban/i;

/** Display-time redaction (the API should also redact): secrets hidden, bank numbers masked to the last 3 digits. */
export function redactDetails(value) {
  if (Array.isArray(value)) return value.map(redactDetails);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => {
      if (SECRET_KEY.test(k) && !/_count$|exchange/.test(k)) return [k, '[مخفي]'];
      if (BANK_KEY.test(k) && v && !ALREADY_MASKED.test(String(v))) { const t = String(v); return [k, `${'*'.repeat(Math.max(0, t.length - 3))}${t.slice(-3)}`]; }
      return [k, redactDetails(v)];
    }));
  }
  return value;
}

const ENTITY_LABELS = { user: 'المستخدمون', email: 'البريد', brand: 'الماركات', category: 'الفئات', order: 'الطلبات', product: 'الأجهزة', exchange_rates: 'سعر الصرف', settings: 'الإعدادات', users: 'المستخدمون', coupon: 'القسائم', media: 'المكتبة', hero_slide: 'الشرائح', home_section: 'أقسام الرئيسية', faq_item: 'الأسئلة', page: 'الصفحات' };
export function entityLabel(entity) {
  return ENTITY_LABELS[entity] || 'أخرى';
}

// ---- Query (API 1.12): cursor paging, Khartoum day range, entity and action (comma list / prefix*) ----
export const AUDIT_LIMIT = 25;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function validateAuditDates(dateFrom, dateTo) {
  if (dateFrom && !ISO_DAY.test(dateFrom)) return 'تاريخ البداية غير صالح.';
  if (dateTo && !ISO_DAY.test(dateTo)) return 'تاريخ النهاية غير صالح.';
  if (dateFrom && dateTo && dateFrom > dateTo) return 'تاريخ البداية بعد تاريخ النهاية.';
  return '';
}

export function buildAuditQuery({ action = '', entity = '', dateFrom = '', dateTo = '', cursor = '', limit = AUDIT_LIMIT } = {}) {
  const p = { limit: Math.min(50, Math.max(1, Number(limit) || AUDIT_LIMIT)) };
  const items = String(action).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10);
  if (items.length) p.action = items.join(',');
  if (entity) p.entity = entity;
  if (ISO_DAY.test(dateFrom)) p.date_from = dateFrom;
  if (ISO_DAY.test(dateTo)) p.date_to = dateTo;
  if (cursor) p.cursor = cursor;
  return p;
}

/**
 * Details exactly as the API returned them (already redacted server-side), with the client redaction
 * applied on top as defence in depth. Never throws on malformed details.
 */
export function detailsForDisplay(log) {
  return redactDetails(parseDetails(log));
}
