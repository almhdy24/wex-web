// Pure email-settings helpers. Server: wex-api EmailTemplate enum + EmailSettingsRequest (templates merge into the stored map).
// Defaults mirror EmailTemplate::defaultEnabled(); the API returns only the effective values.
export const TEMPLATE_GROUPS = [
  {
    id: 'orders',
    title: 'الطلبات',
    items: [
      { key: 'order_created', name: 'تأكيد إنشاء الطلب', text: 'يصل العميل رقم الطلب وملخصه بعد إتمامه.', defaultOn: false },
      { key: 'payment_received', name: 'استلام إشعار الدفع', text: 'يعلم العميل أن إشعار الدفع وصل وأنه قيد المراجعة.', defaultOn: false },
      { key: 'payment_approved', name: 'قبول الدفع', text: 'يعلم العميل أن الدفع قُبل وأن الطلب مؤكد.', defaultOn: true },
      { key: 'payment_rejected', name: 'رفض الدفع', text: 'يعلم العميل أن الدفع لم يُقبل ليتصرف قبل انتهاء المهلة.', defaultOn: true },
      { key: 'ready_for_pickup', name: 'جاهز للاستلام', text: 'يعلم العميل أن طلبه جاهز في المحل.', defaultOn: true },
      { key: 'out_for_delivery', name: 'خرج للتوصيل', text: 'يعلم العميل أن طلبه في الطريق إليه.', defaultOn: false },
      { key: 'order_completed', name: 'اكتمال الطلب', text: 'رسالة شكر بعد تسليم الطلب.', defaultOn: false },
      { key: 'order_expired', name: 'انتهاء مهلة الطلب', text: 'يعلم العميل أن الطلب أُلغي لانتهاء مهلة الدفع.', defaultOn: false },
      { key: 'lock_warning', name: 'قرب انتهاء تثبيت السعر', text: 'ينبه العميل قبل أن ينتهي تثبيت السعر.', defaultOn: false },
    ],
  },
  {
    id: 'account',
    title: 'الحساب',
    items: [
      { key: 'account_deletion_requested', name: 'طلب حذف الحساب', text: 'يؤكد للعميل طلب الحذف وموعد تنفيذه.', defaultOn: true },
      { key: 'account_deletion_cancelled', name: 'إلغاء حذف الحساب', text: 'يؤكد للعميل أن طلب الحذف أُلغي.', defaultOn: true },
    ],
  },
  {
    id: 'admin',
    title: 'الإدارة',
    items: [
      { key: 'payment_accounts_changed', name: 'تغيير حسابات الدفع', text: 'ينبه الإدارة عند تعديل حسابات الدفع. لا يصل العملاء.', defaultOn: false },
    ],
  },
];

export const TEMPLATE_KEYS = TEMPLATE_GROUPS.flatMap((g) => g.items.map((i) => i.key));
export const templateName = (key) => TEMPLATE_GROUPS.flatMap((g) => g.items).find((i) => i.key === key)?.name || key;

/**
 * Minimal PATCH /admin/settings body for a change. Only keys that differ from `current` are sent, and only known
 * template keys. Returns {} when nothing changed.
 * @param {{enabled:boolean,templates:Record<string,boolean>}} current
 * @param {{enabled?:boolean,templates?:Record<string,boolean>}} change
 */
export function buildEmailPatch(current, change = {}) {
  const out = {};
  if (typeof change.enabled === 'boolean' && change.enabled !== Boolean(current?.enabled)) out.email_enabled = change.enabled;
  const tpl = {};
  Object.entries(change.templates || {}).forEach(([k, v]) => {
    if (TEMPLATE_KEYS.includes(k) && typeof v === 'boolean' && v !== Boolean(current?.templates?.[k])) tpl[k] = v;
  });
  if (Object.keys(tpl).length) out.email_templates_enabled = tpl;
  return out;
}

/** The change that restores `current` after `patch` was applied. */
export function undoEmailPatch(current, patch) {
  const change = {};
  if ('email_enabled' in patch) change.enabled = Boolean(current.enabled);
  if (patch.email_templates_enabled) {
    change.templates = {};
    Object.keys(patch.email_templates_enabled).forEach((k) => { change.templates[k] = Boolean(current.templates?.[k]); });
  }
  return change;
}

/** Local state after a patch, so the UI updates before the status reload. */
export function applyEmailPatch(current, patch) {
  return {
    ...current,
    enabled: 'email_enabled' in patch ? patch.email_enabled : current.enabled,
    templates: { ...current.templates, ...(patch.email_templates_enabled || {}) },
  };
}

export function toggleToastText(patch) {
  if ('email_enabled' in patch) return patch.email_enabled ? 'تم تشغيل البريد الإلكتروني' : 'تم إيقاف البريد الإلكتروني';
  const [k, v] = Object.entries(patch.email_templates_enabled || {})[0] || [];
  return k ? `${v ? 'تم تفعيل' : 'تم إيقاف'} رسالة ${templateName(k)}` : 'تم حفظ الإعداد';
}

/** Why a test mail failed, in words that say what to do. */
export function testEmailError(err) {
  if (err?.status === 429) {
    const mins = err.retryAfter ? Math.max(1, Math.ceil(err.retryAfter / 60)) : null;
    return `استخدمت 3 رسائل تجريبية في هذه الساعة.${mins ? ` أعد المحاولة بعد ${mins} دقيقة.` : ' أعد المحاولة في الساعة القادمة.'}`;
  }
  const f = err?.fields || {};
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  if (f.quota) return String(first(f.quota));
  if (f.email) return String(first(f.email));
  return null; // caller falls back to the shared API error toast
}

export function limitsSentence(email) {
  const d = email?.today?.limit;
  const h = email?.hour?.limit;
  return d && h ? `الحد الحالي ${d} رسالة في اليوم و${h} في الساعة.` : '';
}
