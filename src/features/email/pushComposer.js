/** Notification composer rules; mirrors wex-api PushAdminController::broadcast. */
export const SEGMENTS = {
  customers: 'جميع العملاء',
  'with-open-orders': 'العملاء ذوو الطلبات المفتوحة',
  all: 'الجميع (العملاء والإدارة)',
};

export function validateBroadcast({ title = '', body = '', link = '' }) {
  const e = {};
  const t = title.trim();
  const b = body.trim();
  const l = link.trim();
  if (!t) e.title = 'أدخل عنوان الإشعار.';
  else if (t.length > 120) e.title = 'العنوان يتجاوز 120 حرفاً.';
  if (!b) e.body = 'أدخل نص الإشعار.';
  else if (b.length > 500) e.body = 'النص يتجاوز 500 حرف.';
  if (l && (!l.startsWith('/') || l.startsWith('//'))) e.link = 'الرابط مسار داخلي يبدأ بعلامة / مثل /notifications.';
  return e;
}
