import { isValidSudanPhone, normalizeSudanPhone } from './formatters';
import { NOTES_MAX } from './checkoutDraft';

/**
 * Client-side checks that mirror the API's field rules, so the same keys (contact_phone, delivery_address,
 * shipping_zone_id, customer_notes) carry both local and server errors. Messages say what is wrong and what to do.
 */

/** Step 1: contact. @returns {Record<string, string>} */
export function validateContact({ phone, notes }) {
  const errors = {};
  if (!String(phone || '').trim()) {
    errors.contact_phone = 'أدخل رقم الهاتف';
  } else if (!isValidSudanPhone(normalizeSudanPhone(phone))) {
    errors.contact_phone = 'رقم الهاتف غير صحيح. أدخل 10 أرقام تبدأ بـ 09 أو 01';
  }
  if (String(notes || '').length > NOTES_MAX) {
    errors.customer_notes = `الملاحظات أطول من ${NOTES_MAX} حرفًا. اختصرها`;
  }
  return errors;
}

/** Step 2: pickup or delivery. @returns {Record<string, string>} */
export function validateDelivery({ orderType, zoneId, address }) {
  const errors = {};
  if (orderType === 'delivery') {
    if (!String(zoneId || '').trim()) errors.shipping_zone_id = 'اختر منطقة التوصيل';
    if (!String(address || '').trim()) errors.delivery_address = 'اكتب العنوان بالتفصيل، مثل الحي والشارع';
  }
  return errors;
}

/**
 * The furthest step the draft may open: 1 until the contact step is valid, 2 until delivery is valid.
 * Used to clamp ?step= so a pasted or restored URL cannot skip validation.
 */
export function maxReachableStep(draft) {
  if (Object.keys(validateContact(draft)).length > 0) return 1;
  if (Object.keys(validateDelivery(draft)).length > 0) return 2;
  return 3;
}
