import { formatSdg, formatDate } from './formatters';
import { ORDER_STATUS_LABELS } from './orderState';

/**
 * Plain-text order summary for sharing (WhatsApp, notes). No bank details, no phone, no address:
 * it is safe to paste anywhere.
 * @param {object} order GET /orders/{no} data
 * @returns {string}
 */
export function buildOrderShareText(order) {
  if (!order) return '';
  const lines = [];
  lines.push(`طلب ${order.order_number} من ويكس تكنولوجي`);
  lines.push(`الحالة: ${ORDER_STATUS_LABELS[order.status] || order.status_label || ''}`.trim());
  if (order.created_at) lines.push(`التاريخ: ${formatDate(order.created_at)}`);
  (order.items || []).forEach((i) => {
    lines.push(`- ${i.name} × ${i.quantity}: ${formatSdg(i.line_total_sdg)}`);
  });
  if (Number(order.discount_sdg) > 0) lines.push(`خصم التطبيق: - ${formatSdg(order.discount_sdg)}`);
  if (Number(order.coupon_discount_sdg) > 0) lines.push(`رمز الخصم${order.coupon_code ? ` ${order.coupon_code}` : ''}: - ${formatSdg(order.coupon_discount_sdg)}`);
  if (Number(order.delivery_fee_sdg) > 0) lines.push(`رسوم التوصيل: ${formatSdg(order.delivery_fee_sdg)}`);
  lines.push(`الإجمالي: ${formatSdg(order.total_sdg)}`);
  return lines.join('\n');
}
