import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Trash2, Pencil, Check } from 'lucide-react';
import { adminApi } from '../../../api/admin';
import { moveId } from './specManagerLogic';
import styles from './SpecManager.module.css';

/** Options of one select/multiselect field: add, rename, hide, delete, reorder. */
export default function OptionsManager({ fieldId, onToast }) {
  const [opts, setOpts] = useState(null);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(null); // {id,label}
  const fail = (e) => onToast?.(e);

  const load = useCallback(() => adminApi.getFieldOptions(fieldId).then((r) => setOpts(r.data || [])).catch((e) => { fail(e); setOpts([]); }), [fieldId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const run = (p) => p.then(load).catch(fail);
  const add = () => { const t = text.trim(); if (!t) return; setText(''); run(adminApi.addFieldOption(fieldId, t)); };
  const move = (id, dir) => { const ids = moveId(opts.map((o) => o.id), id, dir); if (ids) run(adminApi.reorderFieldOptions(fieldId, ids)); };
  const rename = () => { const { id, label } = edit; setEdit(null); if (label.trim()) run(adminApi.updateSpecOption(id, { label_ar: label.trim() })); };

  if (!opts) return <p className={styles.help}>جارٍ تحميل الخيارات...</p>;
  return (
    <div className={styles.opts}>
      <p className={styles.optsTitle}>الخيارات</p>
      <ul className={styles.optList}>
        {opts.map((o) => (
          <li key={o.id} className={`${styles.optRow} ${Number(o.is_active) ? '' : styles.dim}`}>
            {edit?.id === o.id ? (
              <input autoFocus className={styles.input} value={edit.label} onChange={(e) => setEdit({ id: o.id, label: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && rename()} />
            ) : <span className={styles.optLabel}>{o.label_ar}{Number(o.is_custom) ? <em className={styles.tagMini}>مضاف</em> : null}</span>}
            {edit?.id === o.id ? <button type="button" className={styles.icon} aria-label="حفظ الاسم" onClick={rename}><Check size={16} aria-hidden="true" /></button> : <button type="button" className={styles.icon} aria-label="تعديل الاسم" onClick={() => setEdit({ id: o.id, label: o.label_ar })}><Pencil size={16} aria-hidden="true" /></button>}
            <button type="button" className={styles.icon} aria-label="تقديم" onClick={() => move(o.id, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.icon} aria-label="تأخير" onClick={() => move(o.id, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.icon} aria-label={Number(o.is_active) ? 'إخفاء الخيار' : 'إظهار الخيار'} onClick={() => run(adminApi.hideSpecOption(o.id, Boolean(Number(o.is_active))))}>{Number(o.is_active) ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}</button>
            <button type="button" className={`${styles.icon} ${styles.danger}`} aria-label="حذف الخيار" onClick={() => run(adminApi.deleteSpecOption(o.id))}><Trash2 size={16} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <div className={styles.addRow}>
        <input className={styles.input} value={text} maxLength={60} placeholder="خيار جديد" aria-label="خيار جديد" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className={styles.btnLine} disabled={!text.trim()} onClick={add}>أضف</button>
      </div>
    </div>
  );
}
