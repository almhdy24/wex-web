import React from 'react';
import { Check } from 'lucide-react';
import { buildOrderTimeline } from './orderLogic';
import { formatKhartoumStamp } from './orderCsv';
import styles from './orders.module.css';

const STATE_TEXT = {
  done: 'مكتمل',
  current: 'الخطوة الحالية',
  upcoming: 'لاحقاً',
  rejected: 'رُفض الإشعار. بانتظار إشعار جديد',
  cancelled: 'ملغي',
  expired: 'انتهت المهلة',
};
const CLASS = { done: 'tlDone', current: 'tlCurrent', upcoming: 'tlUpcoming', rejected: 'tlRejected', cancelled: 'tlCancelled', expired: 'tlExpired' };

/** Real path of the order (pickup or delivery) with done/current/rejected/expired/upcoming steps. */
export default function OrderTimeline({ order }) {
  const steps = buildOrderTimeline(order);
  if (steps.length === 0) return null;
  return (
    <ol className={styles.tl} aria-label="مسار الطلب">
      {steps.map((st) => (
        <li key={st.key} className={`${styles.tlItem} ${styles[CLASS[st.state]] || ''}`} aria-current={st.state === 'current' ? 'step' : undefined}>
          <span className={styles.tlDot} aria-hidden="true">{st.state === 'done' ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : st.state === 'rejected' || st.state === 'cancelled' || st.state === 'expired' ? '!' : ''}</span>
          <span className={styles.tlBody}>
            <span className={styles.tlLabel}>{st.label}</span>
            <span className={styles.tlState}>
              {STATE_TEXT[st.state]}
              {st.at ? <> · <bdi className={styles.num}>{formatKhartoumStamp(st.at)}</bdi></> : null}
            </span>
            {st.note ? <p className={styles.tlNote}>السبب: {st.note}</p> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
