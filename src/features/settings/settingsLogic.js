/**
 * Settings cards logic: store hours, data retention, reviewer account.
 * Server rules (wex-api SettingService, AppConfigSettingsRequest, ReviewerAccountRequest) stay the authority.
 */

// ---- Store hours: {"1":{"open":"09:00","close":"21:00"},"5":null}, ISO weekdays 1 (Mon) to 7 (Sun) ----
export const HOURS_DAYS = [
  { key: '6', label: 'السبت' }, { key: '7', label: 'الأحد' }, { key: '1', label: 'الاثنين' }, { key: '2', label: 'الثلاثاء' },
  { key: '3', label: 'الأربعاء' }, { key: '4', label: 'الخميس' }, { key: '5', label: 'الجمعة' },
];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** API value (JSON string, object or empty) -> editable rows { key: {closed, open, close} }. */
export function parseHours(raw) {
  let obj = {};
  try { obj = typeof raw === 'string' && raw.trim() ? JSON.parse(raw) : (raw && typeof raw === 'object' ? raw : {}); } catch { obj = {}; }
  const rows = {};
  HOURS_DAYS.forEach(({ key }) => {
    const slot = obj[key];
    rows[key] = slot && typeof slot === 'object' ? { closed: false, open: slot.open || '09:00', close: slot.close || '21:00' } : { closed: !slot && key in obj, open: '09:00', close: '21:00', unset: !(key in obj) };
  });
  return rows;
}

export function validateHours(rows) {
  const e = {};
  HOURS_DAYS.forEach(({ key }) => {
    const r = rows[key];
    if (!r || r.closed || r.unset) return;
    if (!HHMM.test(r.open) || !HHMM.test(r.close)) e[key] = 'أدخل وقتاً صحيحاً.';
    else if (r.close <= r.open) e[key] = 'وقت الإغلاق بعد وقت الفتح.';
  });
  return e;
}

/** Rows -> API body. Days never touched stay out of the map (unknown), closed days are null. */
export function hoursPayload(rows) {
  const out = {};
  HOURS_DAYS.forEach(({ key }) => {
    const r = rows[key];
    if (!r || r.unset) return;
    out[key] = r.closed ? null : { open: r.open, close: r.close };
  });
  return out;
}

// ---- Retention ----
export const RETENTION_LIMITS = {
  order_retention_days: { min: 30, max: 3650, label: 'مدة حفظ الطلبات المنتهية (بالأيام)' },
  account_deletion_grace_days: { min: 1, max: 90, label: 'مهلة التراجع عن حذف الحساب (بالأيام)' },
};

export function validateRetention(values) {
  const e = {};
  Object.entries(RETENTION_LIMITS).forEach(([k, { min, max }]) => {
    const s = String(values[k] ?? '').trim();
    const n = Number(s);
    if (!/^\d+$/.test(s) || n < min || n > max) e[k] = `أدخل رقماً صحيحاً بين ${min} و${max}.`;
  });
  return e;
}

export function retentionPayload(values) {
  return {
    order_retention_days: Number(values.order_retention_days),
    account_deletion_grace_days: Number(values.account_deletion_grace_days),
  };
}

// ---- Reviewer account (store-review login). Disabled by default; the code is shown only once. ----
const CODE_RE = /^[A-Za-z0-9._-]{10,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 16 chars from an unambiguous alphabet using crypto.getRandomValues (never Math.random). */
export function generateReviewerCode(cryptoObj = globalThis.crypto) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(16);
  cryptoObj.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function validateReviewer({ enabled, email, code }, { codeSet = false } = {}) {
  const e = {};
  const mail = String(email || '').trim();
  if (mail && !EMAIL_RE.test(mail)) e.email = 'أدخل بريداً إلكترونياً صحيحاً.';
  if (code && !CODE_RE.test(code)) e.code = 'الرمز من 10 إلى 64 خانة: حروف إنجليزية وأرقام ونقطة وشرطة.';
  if (enabled && !mail) e.email = 'أدخل بريد حساب المراجعة قبل التفعيل.';
  if (enabled && !code && !codeSet) e.code = 'أنشئ رمزاً قبل التفعيل.';
  return e;
}

/** Body for PATCH /admin/settings. `code` is sent only when a new one was generated or typed. */
export function reviewerPayload({ enabled, email, code }) {
  const body = { enabled: Boolean(enabled), email: String(email || '').trim().toLowerCase() };
  if (code) body.code = code;
  return { reviewer_account: body };
}

// ---- Operating limits (API 1.11): review_sla_hours 1-720, max_open_orders 1-50 ----
export const LIMIT_RULES = {
  review_sla_hours: { min: 1, max: 720, label: 'مهلة مراجعة إشعار التحويل (بالساعات)' },
  max_open_orders: { min: 1, max: 50, label: 'الحد الأقصى للطلبات المفتوحة لكل عميل' },
};

/** A limit that was never loaded (older server) is skipped; a loaded or edited one must be an integer in range. */
export function validateLimits(values = {}) {
  const e = {};
  Object.entries(LIMIT_RULES).forEach(([k, { min, max }]) => {
    const raw = values[k];
    if (raw === '' || raw === null || raw === undefined) return;
    const s = String(raw).trim();
    const n = Number(s);
    if (!/^\d+$/.test(s) || n < min || n > max) e[k] = `أدخل رقماً صحيحاً بين ${min} و${max}.`;
  });
  return e;
}

/** Body part for PATCH /admin/settings: only limits that have a value. */
export function limitsPayload(values = {}) {
  const out = {};
  Object.keys(LIMIT_RULES).forEach((k) => {
    const raw = values[k];
    if (raw !== '' && raw !== null && raw !== undefined) out[k] = Number(raw);
  });
  return out;
}

// ---- Trust points (setting trust_points): at most 3, title up to 18, sub up to 30 characters ----
export const TRUST_LIMITS = { max: 3, title: 18, sub: 30 };
export const TRUST_ICONS = [
  { value: 'shield-check', label: 'درع' },
  { value: 'landmark', label: 'مصرف' },
  { value: 'map-pin', label: 'موقع' },
  { value: 'truck', label: 'توصيل' },
  { value: 'clock', label: 'ساعة' },
  { value: 'package', label: 'طرد' },
];

/** Rows for the form from the API list; keeps unknown icon names so a saved list is never altered silently. */
export function parseTrustPoints(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, TRUST_LIMITS.max).map((p) => ({
    icon: String(p?.icon || 'shield-check'),
    title: String(p?.title ?? ''),
    sub: String(p?.sub ?? ''),
    active: p?.active !== false,
  }));
}

/** { rowIndex: {title?, sub?}, list?: message } for the rows, empty when valid. {duration} and {address} tokens are allowed in sub. */
export function validateTrustPoints(rows) {
  const e = {};
  if (rows.length > TRUST_LIMITS.max) e.list = `الحد الأقصى ${TRUST_LIMITS.max} نقاط.`;
  rows.forEach((r, i) => {
    const row = {};
    if (!r.title.trim()) row.title = 'أدخل العنوان.';
    else if (r.title.trim().length > TRUST_LIMITS.title) row.title = `العنوان حتى ${TRUST_LIMITS.title} حرفًا.`;
    if (r.sub.trim().length > TRUST_LIMITS.sub) row.sub = `النص حتى ${TRUST_LIMITS.sub} حرفًا.`;
    if (Object.keys(row).length) e[i] = row;
  });
  return e;
}

/** Body for PATCH /admin/settings. */
export function trustPointsPayload(rows) {
  return { trust_points: rows.map((r) => ({ icon: r.icon, title: r.title.trim(), sub: r.sub.trim(), active: Boolean(r.active) })) };
}
