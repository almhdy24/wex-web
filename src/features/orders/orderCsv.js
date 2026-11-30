import { ORDER_STATUS_LABELS } from '../../utils/orderState';
import { SHOP_TIME_ZONE } from '../dashboard/dashboardLogic';

/** 'YYYY-MM-DD HH:mm' in Africa/Khartoum, or '' for a missing/invalid value. */
export function formatKhartoumStamp(value) {
  const t = new Date(value).getTime();
  if (!value || Number.isNaN(t)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(t)).reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export const ORDER_CSV_COLUMNS = [
  { header: 'رقم الطلب', value: (o) => o.order_number },
  { header: 'العميل', value: (o) => o.customer_name || o.customer?.name || '' },
  { header: 'الهاتف', text: true, value: (o) => o.customer_phone || o.customer?.phone || o.delivery_phone || '' },
  { header: 'الإجمالي (ج.س)', value: (o) => Number(o.total_sdg) || 0 },
  { header: 'الاستلام', value: (o) => (o.delivery_type === 'delivery' ? 'توصيل' : 'استلام') },
  { header: 'الحالة', value: (o) => ORDER_STATUS_LABELS[o.status] || o.status || '' },
  { header: 'التاريخ (الخرطوم)', value: (o) => formatKhartoumStamp(o.created_at) },
];
