import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { whatsappTemplates, whatsappHref } from './orderLogic';
import styles from './orders.module.css';
import Picker from '../../components/admin/Picker';

/** WhatsApp to the customer with a prefilled Arabic template the staff can read before sending. */
export default function WhatsAppMessage({ order, shopName }) {
  const templates = whatsappTemplates(order, { shopName });
  const [id, setId] = useState('');
  useEffect(() => {
    setId(templates[templates.length > 1 ? 1 : 0]?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.status]);
  const current = templates.find((t) => t.id === id) || templates[0];
  const href = current ? whatsappHref(order, current.text) : null;
  if (!href) return null;
  return (
    <div className={styles.wa}>
      <div className={styles.label}>رسالة واتساب للعميل</div>
      <Picker id="wa-template" ariaLabel="رسالة واتساب للعميل" value={current.id} onChange={(v) => setId(v)} options={templates.map((t) => ({ value: t.id, label: t.label }))} />
      <p className={styles.preview} dir="rtl">{current.text}</p>
      <a className={styles.link} href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={16} aria-hidden="true" />
        <span>فتح واتساب</span>
      </a>
    </div>
  );
}
