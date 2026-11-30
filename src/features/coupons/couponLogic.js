/**
 * Coupon form logic. Dates are shown and typed in Africa/Khartoum (UTC+2, no DST) but always sent
 * to the API as UTC ISO strings. The server stays the authority (wex-api CouponAdminRequest):
 * code 3-32 chars [A-Z0-9_-], percent 1-90, fixed >= 1 SDG, min_total >= 0, limits >= 1 or empty.
 */
import { localInputToIso, isoToLocalInput } from '../../pages/admin/promotions/promoLogic';

export const EMPTY_COUPON = {
  code: '', type: 'percent', value: '', min_total: '', max_uses: '', per_user_limit: '', starts_local: '', ends_local: '', active: true,
};

const toAscii = (v) => String(v ?? '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
const intOrNull = (v) => {
  const s = toAscii(v).trim();
  if (s === '') return null;
  return /^\d{1,10}$/.test(s) ? Number(s) : NaN;
};

export function normalizeCode(raw) {
  return toAscii(raw).replace(/\s+/g, '').toUpperCase();
}

export function validateCoupon(f) {
  const e = {};
  const code = normalizeCode(f.code);
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) e.code = 'الرمز من 3 إلى 32 حرفاً إنجليزياً أو رقماً أو شرطة.';
  const value = intOrNull(f.value);
  if (value === null || Number.isNaN(value) || value < 1) e.value = 'أدخل قيمة الخصم رقماً صحيحاً.';
  else if (f.type === 'percent' && value > 90) e.value = 'النسبة يجب أن تكون بين 1 و90.';
  if (!['percent', 'fixed'].includes(f.type)) e.type = 'اختر نوع الخصم: نسبة أو مبلغ ثابت.';
  const min = intOrNull(f.min_total);
  if (Number.isNaN(min)) e.min_total = 'أدخل رقماً صحيحاً.';
  ['max_uses', 'per_user_limit'].forEach((k) => {
    const n = intOrNull(f[k]);
    if (Number.isNaN(n) || n === 0) e[k] = 'أدخل رقماً صحيحاً من 1، أو اتركه فارغاً.';
  });
  const s = f.starts_local ? Date.parse(`${f.starts_local}:00+02:00`) : null;
  const en = f.ends_local ? Date.parse(`${f.ends_local}:00+02:00`) : null;
  if (f.starts_local && Number.isNaN(s)) e.starts_local = 'التاريخ غير صالح.';
  if (f.ends_local && Number.isNaN(en)) e.ends_local = 'التاريخ غير صالح.';
  if (s !== null && en !== null && !Number.isNaN(s) && !Number.isNaN(en) && en <= s) e.ends_local = 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.';
  return e;
}

/**
 * API body. Empty optional fields are sent as null so an edit can clear them.
 * `existing` (edit mode with redemptions) omits the code when unchanged so the lock rule is not hit.
 */
export function couponPayload(f, existing = null) {
  const body = {
    type: f.type,
    value: intOrNull(f.value),
    min_total: intOrNull(f.min_total) ?? 0,
    max_uses: intOrNull(f.max_uses),
    per_user_limit: intOrNull(f.per_user_limit),
    starts_at: f.starts_local ? localInputToIso(f.starts_local) : null,
    ends_at: f.ends_local ? localInputToIso(f.ends_local) : null,
    active: Boolean(f.active),
  };
  const code = normalizeCode(f.code);
  if (!existing || existing.code !== code) body.code = code;
  return body;
}

export function couponToForm(c) {
  return {
    code: c.code || '',
    type: c.type || 'percent',
    value: c.value ?? '',
    min_total: c.min_total ? String(c.min_total) : '',
    max_uses: c.max_uses ?? '',
    per_user_limit: c.per_user_limit ?? '',
    starts_local: isoToLocalInput(c.starts_at),
    ends_local: isoToLocalInput(c.ends_at),
    active: Boolean(c.active),
  };
}

/** نشط | مجدول | منتهي | متوقف | مستنفد */
export function couponStatus(c, now = Date.now()) {
  if (!c.active) return 'متوقف';
  if (c.max_uses != null && Number(c.used_count) >= Number(c.max_uses)) return 'مستنفد';
  if (c.ends_at && new Date(c.ends_at).getTime() <= now) return 'منتهي';
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return 'مجدول';
  return 'نشط';
}

export function describeValue(c) {
  return c.type === 'percent' ? `${c.value}%` : `${new Intl.NumberFormat('en-US').format(c.value)} ج.س`;
}
