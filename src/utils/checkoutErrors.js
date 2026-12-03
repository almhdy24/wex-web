import { describeApiError, fieldErrors } from '../api/errorMapper';
import { t } from './strings';

/**
 * Checkout failures reduced to what the page can act on. API contract: {error:{code,message,fields,request_id}}.
 * The server message is Arabic and already says what happened; this adds the next step.
 */

/** API field name -> checkout step and the DOM id of its control (first error gets the focus). */
export const CHECKOUT_FIELDS = {
  contact_phone: { step: 1, id: 'checkout-phone-input' },
  customer_notes: { step: 1, id: 'checkout-notes-input' },
  shipping_zone_id: { step: 2, id: 'checkout-zone-select' },
  delivery_address: { step: 2, id: 'checkout-address-input' },
  order_type: { step: 2, id: 'checkout-type-pickup' },
  coupon_code: { step: 3, id: 'checkout-coupon-input' },
};

const FIELD_ORDER = Object.keys(CHECKOUT_FIELDS);

/** First field (in form order) that has an error: {name, step, id} or null. */
export function firstErrorField(errors) {
  const name = FIELD_ORDER.find((k) => errors && errors[k]);
  return name ? { name, ...CHECKOUT_FIELDS[name] } : null;
}

/**
 * Message for the coupon box. fields.coupon_code is the contract; anything else falls back to the
 * generic mapping so a throttled or offline validation never shows a wrong "invalid code".
 * @param {unknown} error
 */
export function couponErrorMessage(error) {
  const fields = fieldErrors(error);
  if (fields.coupon_code) return fields.coupon_code;
  const info = describeApiError(error, 'تعذر التحقق من رمز الخصم، أعد المحاولة بعد قليل');
  return info.message;
}

/**
 * @param {unknown} error ApiError
 * @returns {{kind: 'idempotency'|'orders_disabled'|'open_orders_limit'|'maintenance'|'validation'|'rate'|'network'|'server'|'conflict'|'other',
 *   message: string, fields: Record<string, string>, requestId: string|null, action: 'orders'|'cart'|'retry'|null}}
 */
export function classifyCheckoutError(error) {
  const info = describeApiError(error, 'تعذر تأكيد الطلب، أعد المحاولة بعد قليل');
  const fields = info.fields;
  const base = { fields, requestId: info.showReference ? info.requestId : null };

  if (info.code === 'IDEMPOTENCY_KEY_REUSED') {
    return {
      ...base, kind: 'idempotency', action: 'cart',
      message: 'تعذر إرسال الطلب لأن محاولة سابقة بالرمز نفسه لا تطابق هذه السلة. عدّل السلة ثم أعد المحاولة، أو راجع طلباتي.',
    };
  }
  if (fields.orders) {
    return { ...base, kind: 'orders_disabled', action: null, message: fields.orders };
  }
  if (info.status === 409 && /غير المكتملة/.test(error?.message || '')) {
    return {
      ...base, kind: 'open_orders_limit', action: 'orders',
      message: 'لديك عدد كبير من الطلبات غير المكتملة. أكمل الدفع أو ألغِ بعضها من طلباتي ثم أعد المحاولة.',
    };
  }
  if (info.status === 503) {
    return { ...base, kind: 'maintenance', action: 'retry', message: 'المتجر في صيانة قصيرة. أعد المحاولة بعد قليل.' };
  }
  if (info.code === 'VALIDATION_FAILED' || info.status === 422) {
    return { ...base, kind: 'validation', action: null, message: info.message };
  }
  if (info.code === 'RATE_LIMITED' || info.status === 429) {
    return { ...base, kind: 'rate', action: 'retry', message: info.message };
  }
  // The request may have reached the server: say the order is being verified and never resubmit by ourselves.
  // A manual retry reuses the same Idempotency-Key (utils/idempotency), so it cannot create a second order.
  if (info.status === 0) {
    return { ...base, kind: 'network', action: 'orders', message: t('order.verifying') };
  }
  if (typeof info.status === 'number' && info.status >= 500) {
    return { ...base, kind: 'server', action: 'orders', message: t('order.verifying') };
  }
  if (info.showReference) {
    return { ...base, kind: 'server', action: 'retry', message: info.message };
  }
  if (info.status === 409) {
    return { ...base, kind: 'conflict', action: 'cart', message: info.message };
  }
  return { ...base, kind: 'other', action: null, message: info.message };
}

/** @param {{maintenance?: {enabled?: boolean, message_ar?: string}}|null|undefined} config */
export function maintenanceState(config) {
  const m = config?.maintenance;
  return m && m.enabled ? { enabled: true, message: m.message_ar || 'المتجر في صيانة قصيرة. نعود قريبًا.' } : { enabled: false, message: '' };
}
