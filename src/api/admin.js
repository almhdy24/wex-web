import { api, apiClient } from './client';
import { promotionsApi } from './promotions';

/** Runs a promotion write, then tells the storefront cache to refetch. */
const promoWrite = (call) => call.then((res) => { promotionsApi.invalidate(); return res; });

function toQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') query.append(k, v);
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export const adminApi = {
  // Operational Dashboard
  getDashboard() {
    return api.get('/admin/dashboard');
  },

  // Staff bell feed: pass the cursor from the previous response as `since`
  getActivity(since = 0, limit = 20) {
    return api.get(`/admin/activity?since=${since}&limit=${limit}`);
  },

  // Orders Management
  getOrders(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return api.get(`/admin/orders${qs ? `?${qs}` : ''}`);
  },

  getOrderDetail(orderNumber) {
    return api.get(`/admin/orders/${encodeURIComponent(orderNumber)}`);
  },

  addOrderNote(orderNumber, note) {
    return api.post(`/admin/orders/${encodeURIComponent(orderNumber)}/notes`, { note });
  },

  updateOrderStatus(orderNumber, { status, note, courier_name, courier_phone }) {
    const payload = { status };
    if (note) payload.note = note;
    if (courier_name) payload.courier_name = courier_name;
    if (courier_phone) payload.courier_phone = courier_phone;
    return api.patch(`/admin/orders/${encodeURIComponent(orderNumber)}/status`, payload);
  },

  async extendLock(orderNumber, hours = 4) {
    // POST /admin/orders/{no}/extend-lock {hours}; servers that only know the older /lock route answer 404.
    const body = { hours: Number(hours) };
    try {
      return await api.post(`/admin/orders/${encodeURIComponent(orderNumber)}/extend-lock`, body);
    } catch (err) {
      if (err?.status === 404) return api.post(`/admin/orders/${encodeURIComponent(orderNumber)}/lock`, body);
      throw err;
    }
  },

  resetOrphanOrder(orderNumber) {
    return api.post(`/admin/orders/${encodeURIComponent(orderNumber)}/reset-orphan`);
  },

  // approve: {action:'approve', note?}; reject: {action:'reject', reason_code, reason_text?} (reason_text required for 'other')
  reviewPaymentProof(orderNumber, proofId, { action, note, reason_code, reason_text }) {
    return api.post(`/admin/orders/${encodeURIComponent(orderNumber)}/proofs/${proofId}/review`, {
      action,
      note: note || undefined,
      reason_code: reason_code || undefined,
      reason_text: reason_text || undefined,
    });
  },

  getPaymentProofImage(orderNumber, proofId) {
    return apiClient(`/orders/${encodeURIComponent(orderNumber)}/payment-proof/${proofId}/image`);
  },

  // Product Catalog CRUD
  getProducts(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return api.get(`/admin/products${qs ? `?${qs}` : ''}`);
  },

  // Promotions / ads
  getPromotions() {
    return api.get('/admin/promotions');
  },
  getPromotion(id) {
    return api.get(`/admin/promotions/${id}`);
  },
  createPromotion(payload) {
    return promoWrite(api.post('/admin/promotions', payload));
  },
  updatePromotion(id, payload) {
    return promoWrite(api.patch(`/admin/promotions/${id}`, payload));
  },
  deletePromotion(id) {
    return promoWrite(api.delete(`/admin/promotions/${id}`));
  },
  togglePromotion(id) {
    return promoWrite(api.patch(`/admin/promotions/${id}/toggle`, {}));
  },
  duplicatePromotion(id) {
    return promoWrite(api.post(`/admin/promotions/${id}/duplicate`, {}));
  },
  uploadPromotionImage(id, formData) {
    return promoWrite(api.post(`/admin/promotions/${id}/image`, formData));
  },

  /** Spec schema per product type (single source of truth, shared with the server validation). */
  getSpecSchema() {
    return api.get('/spec-schema');
  },

  // ---- Spec engine (admin): schema incl. private/hidden, product types, fields, options ----
  getAdminSpecSchema(params = {}) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return api.get(`/admin/spec-schema${qs ? `?${qs}` : ''}`);
  },
  getProductTypes(categoryId) {
    return api.get(`/admin/product-types${categoryId ? `?category_id=${categoryId}` : ''}`);
  },
  createProductType(payload) {
    return api.post('/admin/product-types', payload);
  },
  updateProductType(id, payload) {
    return api.patch(`/admin/product-types/${id}`, payload);
  },
  hideProductType(id, hidden) {
    return api.patch(`/admin/product-types/${id}/hide`, { hidden: Boolean(hidden) });
  },
  reorderProductTypes(ids) {
    return api.post('/admin/product-types/reorder', { ids });
  },
  getSpecFields(params = {}) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return api.get(`/admin/spec-fields${qs ? `?${qs}` : ''}`);
  },
  createSpecField(payload) {
    return api.post('/admin/spec-fields', payload);
  },
  updateSpecField(id, payload) {
    return api.patch(`/admin/spec-fields/${id}`, payload);
  },
  deleteSpecField(id) {
    return api.delete(`/admin/spec-fields/${id}`);
  },
  hideSpecField(id, hidden) {
    return api.patch(`/admin/spec-fields/${id}/hide`, { hidden: Boolean(hidden) });
  },
  reorderSpecFields(ids) {
    return api.post('/admin/spec-fields/reorder', { ids });
  },
  getFieldOptions(fieldId) {
    return api.get(`/admin/spec-fields/${fieldId}/options`);
  },
  /** Inline custom option; idempotent by label (200 = already existed, 201 = created). */
  addFieldOption(fieldId, labelAr, options) {
    return api.post(`/admin/spec-fields/${fieldId}/options`, { label_ar: labelAr }, options);
  },
  updateSpecOption(id, payload) {
    return api.patch(`/admin/spec-options/${id}`, payload);
  },
  hideSpecOption(id, hidden) {
    return api.patch(`/admin/spec-options/${id}/hide`, { hidden: Boolean(hidden) });
  },
  deleteSpecOption(id) {
    return api.delete(`/admin/spec-options/${id}`);
  },
  reorderFieldOptions(fieldId, ids) {
    return api.post(`/admin/spec-fields/${fieldId}/options/reorder`, { ids });
  },

  restoreProduct(id) {
    return api.post(`/admin/products/${id}/restore`, {});
  },

  getProductCounts() {
    return api.get('/admin/products/counts');
  },

  createProduct(payload) {
    return api.post('/admin/products', payload);
  },

  getProduct(id) {
    return api.get(`/admin/products/${id}`);
  },

  updateProduct(id, payload) {
    return api.patch(`/admin/products/${id}`, payload);
  },

  deleteProduct(id) {
    return api.delete(`/admin/products/${id}`);
  },

  updateStock(id, stockQuantity) {
    return api.patch(`/admin/products/${id}/stock`, { stock_quantity: Number(stockQuantity) });
  },

  linkAccessory(id, accessoryId) {
    return api.post(`/admin/products/${id}/accessories`, { accessory_id: Number(accessoryId) });
  },

  unlinkAccessory(id, accessoryId) {
    return api.delete(`/admin/products/${id}/accessories/${accessoryId}`);
  },

  uploadProductImages(id, formData) {
    return api.post(`/admin/products/${id}/images`, formData);
  },

  updateProductImage(id, imageId, payload) {
    return api.patch(`/admin/products/${id}/images/${imageId}`, payload);
  },

  reorderProductImages(id, order) {
    return api.put(`/admin/products/${id}/images/order`, { order });
  },

  deleteProductImage(id, imageId) {
    return api.delete(`/admin/products/${id}/images/${imageId}`);
  },

  // Categories CRUD
  getCategories() {
    return api.get('/admin/categories');
  },

  createCategory(payload) {
    return api.post('/admin/categories', payload);
  },

  getCategory(id) {
    return api.get(`/admin/categories/${id}`);
  },

  updateCategory(id, payload) {
    return api.patch(`/admin/categories/${id}`, payload);
  },

  deleteCategory(id) {
    return api.delete(`/admin/categories/${id}`);
  },

  // Brands CRUD
  getBrands() {
    return api.get('/admin/brands');
  },

  createBrand(payload) {
    return api.post('/admin/brands', payload);
  },

  getBrand(id) {
    return api.get(`/admin/brands/${id}`);
  },

  updateBrand(id, payload) {
    return api.patch(`/admin/brands/${id}`, payload);
  },

  deleteBrand(id) {
    return api.delete(`/admin/brands/${id}`);
  },

  // Settings & Exchange Rates
  getRates(params = {}) {
    const query = new URLSearchParams(params).toString();
    return api.get(`/admin/rates${query ? `?${query}` : ''}`);
  },

  updateRate(rateSdg) {
    return api.post('/admin/rates', { rate_sdg: Number(rateSdg) });
  },

  getSettings() {
    return api.get('/admin/settings');
  },

  // What the shop still needs before ordering can be opened (fresh installs start closed).
  getSetupStatus() {
    return api.get('/admin/setup-status');
  },

  updateSettings(payload) {
    return api.patch('/admin/settings', payload);
  },

  // Media library (cursor list, multipart upload, soft delete with 409 usage list, restore)
  listMedia(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    const qs = q.toString();
    return api.get(`/admin/media${qs ? `?${qs}` : ''}`);
  },
  uploadMedia(formData) {
    return api.post('/admin/media', formData);
  },
  getMedia(id) {
    return api.get(`/admin/media/${id}`);
  },
  updateMedia(id, payload) {
    return api.patch(`/admin/media/${id}`, payload);
  },
  deleteMedia(id) {
    return api.delete(`/admin/media/${id}`);
  },
  restoreMedia(id) {
    return api.post(`/admin/media/${id}/restore`, {});
  },
  attachProductMedia(productId, mediaIds) {
    return api.post(`/admin/products/${productId}/images`, { media_ids: mediaIds });
  },

  // Email controls and hosting budget (docs/HOSTING-LIMITS.md)
  getEmailStatus() {
    return api.get('/admin/email/status');
  },
  sendTestEmail() {
    return api.post('/admin/email/test', {});
  },
  getHostingStatus() {
    return api.get('/admin/hosting/status');
  },

  // Coupons (admin only)
  getCoupons(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
    const qs = q.toString();
    return api.get(`/admin/coupons${qs ? `?${qs}` : ''}`);
  },
  createCoupon(payload) {
    return api.post('/admin/coupons', payload);
  },
  updateCoupon(id, payload) {
    return api.patch(`/admin/coupons/${id}`, payload);
  },
  deleteCoupon(id) {
    return api.delete(`/admin/coupons/${id}`);
  },

  // Shipping Zones CRUD
  getShippingZones() {
    return api.get('/admin/shipping-zones');
  },

  createShippingZone(payload) {
    return api.post('/admin/shipping-zones', payload);
  },

  updateShippingZone(id, payload) {
    return api.patch(`/admin/shipping-zones/${id}`, payload);
  },

  deleteShippingZone(id) {
    return api.delete(`/admin/shipping-zones/${id}`);
  },

  // Users Management
  getUsers(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return api.get(`/admin/users${qs ? `?${qs}` : ''}`);
  },

  getUser(id) {
    return api.get(`/admin/users/${id}`);
  },

  updateUserRole(id, role) {
    return api.patch(`/admin/users/${id}/role`, { role });
  },

  updateUserStatus(id, isActive) {
    return api.patch(`/admin/users/${id}/status`, { is_active: Boolean(isActive) });
  },

  // Read-only customers (admin, staff): cursor, q, is_active
  getCustomers(params = {}) {
    return api.get(`/admin/customers${toQuery(params)}`);
  },

  // Back-in-stock / price-drop demand per product (admin, staff): cursor, type
  getAlerts(params = {}) {
    return api.get(`/admin/alerts${toQuery(params)}`);
  },

  // Audit trail entry for a CSV export (entity: orders|products). No PII is sent.
  logExport(entity, rowCount, filters = {}) {
    return api.post('/admin/exports/log', { entity, row_count: rowCount, filters });
  },

  // Error reference lookup (admin only)
  getErrorEvent(ref) {
    return api.get(`/admin/error-events/${encodeURIComponent(ref)}`);
  },
  listErrorEvents(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v);
    });
    const qs = query.toString();
    return api.get(`/admin/error-events${qs ? `?${qs}` : ''}`);
  },

  // Audit Logs
  getAuditLogs(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, v);
      }
    });
    const qs = query.toString();
    return api.get(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
};

export default adminApi;
