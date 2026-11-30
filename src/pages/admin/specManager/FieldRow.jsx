import React from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Pencil, Trash2, Lock } from 'lucide-react';
import { typeLabel, FLAGS } from './specManagerLogic';
import styles from './SpecManager.module.css';

/** One field of the scope: summary flags + reorder / hide / edit / delete actions. */
export default function FieldRow({ f, first, last, onMove, onHide, onEdit, onDelete }) {
  const active = Boolean(Number(f.is_active));
  const flags = FLAGS.filter((x) => Number(f[x.key]) && x.key !== 'is_private');
  return (
    <li className={`${styles.row} ${active ? '' : styles.dim}`}>
      <div className={styles.rowMain}>
        <p className={styles.rowTitle}>
          {f.label_ar}
          {Number(f.is_private) ? <span className={styles.priv}><Lock size={12} aria-hidden="true" /> خاص</span> : null}
          {!active ? <span className={styles.tagMini}>مخفي</span> : null}
        </p>
        <p className={styles.rowMeta}><span dir="ltr">{f.key}</span> · {typeLabel(f.type)}{f.unit ? ` · ${f.unit}` : ''}</p>
        {flags.length ? <ul className={styles.flagList}>{flags.map((x) => <li key={x.key}>{x.label}</li>)}</ul> : null}
      </div>
      <div className={styles.rowActions}>
        <button type="button" className={styles.icon} aria-label="تقديم" disabled={first} onClick={() => onMove(f.id, -1)}><ArrowUp size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.icon} aria-label="تأخير" disabled={last} onClick={() => onMove(f.id, 1)}><ArrowDown size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.icon} aria-label={active ? 'إخفاء الحقل' : 'إظهار الحقل'} onClick={() => onHide(f)}>{active ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}</button>
        <button type="button" className={styles.icon} aria-label="تعديل الحقل" onClick={() => onEdit(f)}><Pencil size={18} aria-hidden="true" /></button>
        <button type="button" className={`${styles.icon} ${styles.danger}`} aria-label="حذف الحقل" onClick={() => onDelete(f)}><Trash2 size={18} aria-hidden="true" /></button>
      </div>
    </li>
  );
}
