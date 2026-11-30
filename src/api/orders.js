import { api, apiClient } from './client';

export const ordersApi = {
  /**
   * List authenticated customer's orders
   */
  getOrders(params = {}, options = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return api.get(`/orders${qs ? `?${qs}` : ''}`, options);
  },

  /**
   * Get single order detail by order number
   */
  getOrderDetail(orderNumber, options = {}) {
    return api.get(`/orders/${encodeURIComponent(orderNumber)}`, options);
  },

  /**
   * Create new order
   */
  createOrder(payload, { idempotencyKey } = {}) {
    return api.post('/orders', payload, idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined);
  },

  /**
   * Price preview for the cart (POST /cart/quote, public). coupon_code is optional.
   * Response: {items, subtotal_sdg, discount_percent, discount_sdg, coupon, coupon_discount_sdg, delivery_fee_sdg, total_sdg}
   */
  quote({ items, orderType, zoneId, couponCode }, options = {}) {
    const body = { items: items.map((i) => ({ product_id: i.id ?? i.product_id, quantity: i.quantity })) };
    if (orderType) body.delivery_type = orderType;
    if (orderType === 'delivery' && zoneId) body.shipping_zone_id = Number(zoneId);
    if (couponCode) body.coupon_code = couponCode;
    return api.post('/cart/quote', body, options);
  },

  /**
   * Server-side coupon check for the signed-in customer (POST /coupons/validate, 20/min).
   * Failure: 422 with error.fields.coupon_code.
   */
  validateCoupon({ code, items, orderType, zoneId }) {
    const body = {
      code,
      items: items.map((i) => ({ product_id: i.id ?? i.product_id, quantity: i.quantity })),
    };
    if (orderType) body.order_type = orderType;
    if (orderType === 'delivery' && zoneId) body.shipping_zone_id = Number(zoneId);
    return api.post('/coupons/validate', body);
  },

  /**
   * Cancel pending order
   */
  cancelOrder(orderNumber) {
    return api.post(`/orders/${encodeURIComponent(orderNumber)}/cancel`, {});
  },

  /**
   * Reorder cancelled or expired order
   */
  reorder(orderNumber, { idempotencyKey } = {}) {
    return api.post(
      `/orders/${encodeURIComponent(orderNumber)}/reorder`,
      {},
      idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
    );
  },

  /**
   * Upload bank transfer receipt image (multipart FormData)
   */
  uploadPaymentProof(orderNumber, formData) {
    return api.post(`/orders/${encodeURIComponent(orderNumber)}/payment-proof`, formData);
  },

  /**
   * Stream authorized payment proof image blob
   */
  getPaymentProofImage(orderNumber, proofId) {
    return apiClient(`/orders/${encodeURIComponent(orderNumber)}/payment-proof/${proofId}/image`);
  },
};
