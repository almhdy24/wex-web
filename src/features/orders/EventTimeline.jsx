import React, { useState } from 'react';
import { buildTimelineRows } from './timelineView';
import chip from '../../components/admin/StatusChip.module.css';
import styles from './eventTimeline.module.css';

function Row({ row }) {
  const [open, setOpen] = useState(false);
  const Icon = row.meta.icon;
  const showAbs = row.showAbsolute || open;
  return (
    <li className={`${styles.item} ${row.current ? styles.current : ''}`} aria-current={row.current ? 'step' : undefined} data-event={row.meta.key}>
      <span className={`${styles.dot} ${styles[row.meta.color] || ''}`} aria-hidden="true" />
      <div className={styles.body}>
        <div className={styles.head}>
          <span className={`${chip.chip} ${chip.md} ${chip[row.meta.color] || chip.neutral}`}>
            {Icon ? <Icon size={14} aria-hidden="true" /> : null}
            <span className={chip.label}>{row.meta.label}</span>
          </span>
          <button type="button" className={styles.time} onClick={() => setOpen((o) => !o)} aria-expanded={showAbs} title="إظهار التاريخ والوقت">
            {row.relative}
          </button>
        </div>
        {row.description ? <p className={styles.desc}>{row.description}</p> : null}
        <span className={styles.actor}>{row.actor}</span>
        {showAbs && row.absolute ? <bdi className={styles.abs} dir="ltr">{row.absolute}</bdi> : null}
      </div>
    </li>
  );
}

/** Admin order history: events newest first, current state highlighted. */
export default function EventTimeline({ timeline, now }) {
  const rows = buildTimelineRows(timeline, now);
  if (rows.length === 0) return <p className={styles.empty}>لا توجد سجلات متابعة مسجلة.</p>;
  return (
    <ol className={styles.list} aria-label="سجل الطلب">
      {rows.map((r) => <Row key={r.key} row={r} />)}
    </ol>
  );
}
