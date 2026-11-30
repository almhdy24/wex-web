import React, { useRef, useState } from 'react';
import Modal from '../../../components/common/Modal';
import Button from '../../../components/common/Button';
import SegmentedControl from '../../../components/admin/SegmentedControl';
import ConfirmDialog from '../../../components/admin/ConfirmDialog';
import { uiErrorText } from '../../../utils/uiError';
import OptionsManager from './OptionsManager';
import { FIELD_TYPES, FLAGS, GROUPS, hasOptions, makeKey, validKey, emptyFieldDraft, draftFromRow } from './specManagerLogic';
import styles from './SpecManager.module.css';

/** Create / edit one field. Key and type are fixed after creation (the API rejects changes). */
export default function FieldEditor({ field, onClose, onSave, onToast }) {
  const isNew = !field?.id;
  const [d, setD] = useState(() => (isNew ? emptyFieldDraft() : draftFromRow(field)));
  const [keyTouched, setKeyTouched] = useState(false);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const initial = useRef(JSON.stringify(d)).current;
  const [askClose, setAskClose] = useState(false);
  const dirty = JSON.stringify(d) !== initial;
  const tryClose = () => (dirty && !busy ? setAskClose(true) : onClose());
  const up = (k, v) => setD((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    const e = {};
    if (!d.label_ar.trim()) e.label_ar = 'أدخل اسم الحقل';
    // Arabic-only names have no latin key: fall back to a generated one (the key stays hidden under "متقدم")
    const key = d.key.trim() || makeKey(d.label_ar) || `field_${Date.now().toString(36)}`;
    if (isNew && !validKey(key)) e.key = 'المعرّف أحرف لاتينية صغيرة وأرقام وشرطة سفلية، ويبدأ بحرف';
    const lo = d.min_value === '' ? null : Number(d.min_value);
    const hi = d.max_value === '' ? null : Number(d.max_value);
    if ((lo !== null && !Number.isFinite(lo)) || (hi !== null && !Number.isFinite(hi))) e.max_value = 'أدخل أرقاماً صحيحة';
    else if (lo !== null && hi !== null && lo > hi) e.max_value = 'الحد الأدنى يجب ألا يتجاوز الحد الأعلى';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await onSave({ ...d, key, allow_other: hasOptions(d.type) ? d.allow_other : false }, isNew);
    } catch (x) {
      setErr({ ...(x?.fields || {}), form: uiErrorText(x, 'تعذر حفظ الحقل') });
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={tryClose} title={isNew ? 'إضافة حقل' : 'تعديل الحقل'} maxWidth="640px">
      <div className={styles.form}>
        <label className={styles.lbl}>اسم الحقل
          <input className={styles.input} value={d.label_ar} maxLength={120} aria-invalid={Boolean(err.label_ar)}
            onChange={(e) => { up('label_ar', e.target.value); if (isNew && !keyTouched) up('key', makeKey(e.target.value)); }} />
          {err.label_ar ? <span className={styles.err} role="alert">{err.label_ar}</span> : null}
        </label>
        {isNew ? (
          <>
            <details className={styles.lbl}>
              <summary>متقدم: المعرّف</summary>
              <input className={styles.input} dir="ltr" value={d.key} maxLength={40} aria-invalid={Boolean(err.key)} onChange={(e) => { setKeyTouched(true); up('key', e.target.value); }} />
              {err.key ? <span className={styles.err} role="alert">{err.key}</span> : <span className={styles.help}>يُولَّد تلقائياً ولا يتغير بعد الإنشاء</span>}
            </details>
            <div className={styles.lbl}>النوع
              <SegmentedControl options={FIELD_TYPES} value={d.type} onChange={(v) => up('type', v)} ariaLabel="نوع الحقل" />
            </div>
          </>
        ) : null}
        <label className={styles.lbl}>المجموعة
          <select className={styles.input} value={d.group_key} onChange={(e) => up('group_key', e.target.value)}>
            {GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className={styles.lbl}>الوحدة
          <input className={styles.input} value={d.unit} maxLength={20} onChange={(e) => up('unit', e.target.value)} />
        </label>
        <label className={styles.lbl}>نص مساعد
          <input className={styles.input} value={d.help_ar} maxLength={255} onChange={(e) => up('help_ar', e.target.value)} />
        </label>
        {d.type === 'number' || d.type === 'range' ? (
          <div className={styles.two}>
            <label className={styles.lbl}>الحد الأدنى<input className={styles.input} inputMode="decimal" dir="ltr" value={d.min_value} onChange={(e) => up('min_value', e.target.value)} /></label>
            <label className={styles.lbl}>الحد الأعلى<input className={styles.input} inputMode="decimal" dir="ltr" value={d.max_value} onChange={(e) => up('max_value', e.target.value)} />{err.max_value ? <span className={styles.err} role="alert">{err.max_value}</span> : null}</label>
          </div>
        ) : null}
        <div className={styles.flags}>
          {FLAGS.filter((f) => f.key !== 'allow_other' || hasOptions(d.type)).map((f) => (
            <label key={f.key} className={styles.flag}><input type="checkbox" checked={d[f.key]} onChange={(e) => up(f.key, e.target.checked)} /><span>{f.label}</span></label>
          ))}
        </div>
        {!isNew && hasOptions(field.type) ? <OptionsManager fieldId={field.id} onToast={onToast} /> : null}
        {isNew && hasOptions(d.type) ? <p className={styles.help}>أضف الخيارات بعد إنشاء الحقل.</p> : null}
        {err.form ? <p className={styles.err} role="alert">{err.form}</p> : null}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={tryClose} disabled={busy}>إلغاء</Button>
          <Button onClick={submit} loading={busy}>{isNew ? 'إضافة الحقل' : 'حفظ التعديلات'}</Button>
        </div>
      </div>
      <ConfirmDialog isOpen={askClose} title="تجاهل التغييرات" description="توجد تغييرات غير محفوظة في الحقل." confirmLabel="تجاهل" cancelLabel="متابعة التعديل" variant="warning" onConfirm={() => { setAskClose(false); onClose(); }} onClose={() => setAskClose(false)} />
    </Modal>
  );
}
