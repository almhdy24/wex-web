import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronLeft } from 'lucide-react';
import { visibleUrgent } from './dashboardLogic';
import styles from './queue.module.css';

const fmt = (v) => new Intl.NumberFormat('en-US').format(v);

/** 'تحتاج إلى إجراء': every tile is one link to a pre-filtered list. */
export default function ActionQueue({ queue, revenueText }) {
  const urgent = visibleUrgent(queue.urgent);
  return (
    <section className={styles.section} aria-labelledby="queue-title">
      <div className={styles.head}>
        <h2 id="queue-title" className={styles.title}>تحتاج إلى إجراء</h2>
      </div>
      {urgent.length === 0 ? (
        <p className={styles.empty} role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>لا توجد مهام معلقة الآن.</span>
        </p>
      ) : (
        <ul className={styles.grid}>
          {urgent.map((t) => (
            <li key={t.id}>
              <Link to={t.to} className={`${styles.tile} ${styles[t.tone] || ''}`} aria-label={t.count === null ? `${t.label}، تعذر التحميل` : `${t.label}: ${fmt(t.count)}`}>
                <span className={`${styles.count} ${t.count === null ? styles.unknown : ''}`}>{t.count === null ? '-' : fmt(t.count)}</span>
                <span className={styles.text}>
                  <span className={styles.label}>{t.label}</span>
                  {t.count === null ? <span className={styles.sub}>تعذر التحميل. حدّث الصفحة.</span> : t.hint ? <span className={styles.sub}>{t.hint}</span> : null}
                </span>
                <ChevronLeft size={16} className={styles.arrow} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.totals}>
        {queue.info.map((t) => (
          <Link key={t.id} to={t.to} className={styles.total}>
            <span className={styles.hint}>{t.label}</span>
            <span className={styles.totalNum}>{fmt(t.count)}</span>
          </Link>
        ))}
        {revenueText ? (
          <div className={styles.total}>
            <span className={styles.hint}>مبيعات اليوم</span>
            <span className={styles.totalNum}>{revenueText}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
