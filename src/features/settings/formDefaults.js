/**
 * Settings form state. Nothing here is a real-looking value: a key the API did not send stays empty,
 * so saving a section can never write an invented bank account, policy text or number to the live store.
 */
export const TEXT_KEYS = [
  'shop_name', 'shop_address', 'shop_phone', 'shop_whatsapp', 'working_hours', 'shop_map_link', 'social_facebook', 'social_instagram',
  'footer_text', 'delivery_notes', 'orders_disabled_message', 'policy_inspection_title', 'policy_inspection', 'policy_pickup',
  'policy_return', 'inspection_note', 'returns_note', 'extra_delivery_note', 'bank_name', 'bank_account_name', 'bank_account_number',
];
export const NUMBER_KEYS = ['lock_hours', 'app_discount_percent', 'price_rounding_step', 'low_stock_threshold'];

/** Editable since API 1.11: review SLA (hours) and the cap of open orders per customer. */
export const LIMIT_KEYS = ['review_sla_hours', 'max_open_orders'];

export const EMPTY_FORM = {
  ...Object.fromEntries(LIMIT_KEYS.map((k) => [k, ''])),
  ...Object.fromEntries(TEXT_KEYS.map((k) => [k, ''])),
  ...Object.fromEntries(NUMBER_KEYS.map((k) => [k, ''])),
  orders_enabled: false,
};

/** Merges an API settings payload into the form; only keys present in the payload change anything. */
export function mergeApiSettings(prev, data) {
  const next = { ...prev };
  TEXT_KEYS.forEach((k) => { if (data && data[k] !== undefined && data[k] !== null) next[k] = String(data[k]); });
  // rounding_step_sdg is the retired name of price_rounding_step (the API accepts both and stores one value)
  if (data && (data.price_rounding_step === undefined || data.price_rounding_step === null) && data.rounding_step_sdg) {
    data = { ...data, price_rounding_step: data.rounding_step_sdg };
  }
  NUMBER_KEYS.forEach((k) => { if (data && data[k] !== undefined && data[k] !== null && data[k] !== '') next[k] = Number(data[k]); });
  LIMIT_KEYS.forEach((k) => { if (data && data[k] !== undefined && data[k] !== null && data[k] !== '') next[k] = Number(data[k]); });
  if (data && data.orders_enabled !== undefined && data.orders_enabled !== null) {
    next.orders_enabled = [true, 'true', 1, '1'].includes(data.orders_enabled);
  }
  if (data) {
    next.inspection_note = data.inspection_note ?? data.policy_inspection ?? prev.inspection_note;
    next.returns_note = data.returns_note ?? data.policy_return ?? prev.returns_note;
  }
  return next;
}

/** Bank section: all three fields are required, an empty or never-loaded form cannot be saved. */
export function validateBank(form) {
  const e = {};
  if (!String(form.bank_name || '').trim()) e.bank_name = 'أدخل اسم البنك.';
  if (!String(form.bank_account_name || '').trim()) e.bank_account_name = 'أدخل اسم صاحب الحساب.';
  if (!/^[\d\s-]{4,}$/.test(String(form.bank_account_number || '').trim())) e.bank_account_number = 'أدخل رقم الحساب أرقاماً فقط.';
  return e;
}

export function validateOps(form) {
  const e = {};
  NUMBER_KEYS.forEach((k) => { if (form[k] === '' || form[k] === null || Number.isNaN(Number(form[k]))) e[k] = 'القيمة غير محملة. حدّث الصفحة.'; });
  return e;
}
