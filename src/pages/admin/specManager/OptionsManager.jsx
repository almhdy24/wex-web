import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Trash2, Pencil, Check } from 'lucide-react';
import { adminApi } from '../../../api/admin';
import ConfirmDialog from '../../../components/admin/ConfirmDialog';
import { moveId } from './specManagerLogic';
import styles from './SpecManager.module.css';

/** Options of one select/multiselect field: add, rename, hide, delete, reorder. */
export default function OptionsManager({ fieldId, onToast }) {
  const [opts, setOpts] = useState(null);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(null); // {id,label}
  const [loadFailed, setLoadFailed] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [adding, setAdding] = useState(false);
  const fail = (e) => onToast?.(e);

  const load = useCallback(() => {
    setLoadFailed(false);
    return adminApi.getFieldOptions(fieldId).then((r) => setOpts(r.data || [])).catch((e) => { fail(e); setLoadFailed(true); setOpts((o) => o || []); });
  }, [fieldId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const run = (p) => p.then(load).catch(fail);
  // the text is cleared only once the server accepted the option, so a failure never loses what was typed
  const add = async () => {
    const t = text.trim();
    if (!t || adding) return;
    setAdding(true);
    try { await adminApi.addFieldOption(fieldId, t); setText(''); await load(); } catch (e) { fail(e); } finally { setAdding(false); }
  };
  const move = (id, dir) => { const ids = moveId(opts.map((o) => o.id), id, dir); if (ids) run(adminApi.reorderFieldOptions(fieldId, ids)); };
  const rename = () => { const { id, label } = edit; setEdit(null); if (label.trim()) run(adminApi.updateSpecOption(id, { label_ar: label.trim() })); };

  if (!opts) return <p className={styles.help}>جارٍ تحميل الخيارات...</p>;
  const ids = opts.map((o) => o.id);
  return (
    <div className={styles.opts}>
      <p className={styles.optsTitle}>الخيارات</p>
      {loadFailed ? <p className={styles.err} role="alert">تعذر تحميل الخيارات. <button type="button" className={styles.btnLine} onClick={load}>أعد المحاولة</button></p> : null}
      <ul className={styles.optList}>
        {opts.map((o) => (
          <li key={o.id} className={`${styles.optRow} ${Number(o.is_active) ? '' : styles.dim}`}>
            {edit?.id === o.id ? (
              <input autoFocus className={styles.input} aria-label="اسم الخيار" maxLength={60} value={edit.label} onChange={(e) => setEdit({ id: o.id, label: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && rename()} />
            ) : <span className={styles.optLabel}>{o.label_ar}{Number(o.is_custom) ? <em className={styles.tagMini}>مضاف</em> : null}</span>}
            {edit?.id === o.id ? <button type="button" className={styles.icon} aria-label="حفظ الاسم" onClick={rename}><Check size={16} aria-hidden="true" /></button> : <button type="button" className={styles.icon} aria-label={`تعديل اسم الخيار ${o.label_ar}`} onClick={() => setEdit({ id: o.id, label: o.label_ar })}><Pencil size={16} aria-hidden="true" /></button>}
            <button type="button" className={styles.icon} aria-label={`تقديم الخيار ${o.label_ar}`} disabled={o.id === ids[0]} onClick={() => move(o.id, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.icon} aria-label={`تأخير الخيار ${o.label_ar}`} disabled={o.id === ids[ids.length - 1]} onClick={() => move(o.id, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.icon} aria-label={`${Number(o.is_active) ? 'إخفاء' : 'إظهار'} الخيار ${o.label_ar}`} onClick={() => run(adminApi.hideSpecOption(o.id, Boolean(Number(o.is_active))))}>{Number(o.is_active) ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}</button>
            <button type="button" className={`${styles.icon} ${styles.danger}`} aria-label={`حذف الخيار ${o.label_ar}`} onClick={() => setConfirmDel(o)}><Trash2 size={16} aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <div className={styles.addRow}>
        <input className={styles.input} value={text} maxLength={60} placeholder="خيار جديد" aria-label="خيار جديد" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className={styles.btnLine} disabled={!text.trim() || adding} onClick={add}>{adding ? 'جارٍ الإضافة...' : 'أضف'}</button>
      </div>
      <ConfirmDialog
        isOpen={Boolean(confirmDel)}
        title="حذف الخيار"
        description={confirmDel ? `سيُحذف الخيار «${confirmDel.label_ar}» نهائياً ولا يمكن التراجع. إن كان مستخدماً في أجهزة فالأفضل إخفاؤه.` : ''}
        confirmLabel="حذف"
        onConfirm={() => { const o = confirmDel; setConfirmDel(null); run(adminApi.deleteSpecOption(o.id)); }}
        onClose={() => setConfirmDel(null)}
      />
    </div>
  );
}
