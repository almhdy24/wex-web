import React, { useEffect, useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import Sheet from '../../components/common/Sheet';
import Button from '../../components/common/Button';
import { describeApiError } from '../../api/errorMapper';
import { copyText } from '../../utils/apiToast';
import { validateActionInput, REJECT_REASONS, CANCEL_REASONS } from './orderLogic';
import { formatHoursAr } from '../../utils/arabicDuration';
import styles from './orders.module.css';

/** Quick lock extensions the staff use most (hours). */
export const LOCK_PRESETS = [1, 2, 4];

/**
 * Confirm sheet for one order action. Collects the inputs the action needs (reason with ready-made
 * templates, courier, lock hours), blocks double submits, and keeps the REAL API error inside the
 * sheet with its request id so the staff member can copy it for support.
 * onSubmit(input) must return a promise; resolve closes the sheet, reject shows the error.
 */
export default function OrderActionSheet({ action, onClose, onSubmit }) {
  const [input, setInput] = useState({ reason: '', courierName: '', courierPhone: '', hours: 4 });
  const [errors, setErrors] = useState({});
  const [apiErr, setApiErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const firstRef = useRef(null);

  useEffect(() => {
    if (action) {
      setInput({ reason: '', courierName: '', courierPhone: '', hours: 4 });
      setErrors({});
      setApiErr(null);
    }
  }, [action]);

  if (!action) return null;
  const needs = action.needs || [];
  const reasons = action.kind === 'review' ? REJECT_REASONS : CANCEL_REASONS;
  const set = (k, v) => setInput((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e?.preventDefault();
    if (busyRef.current) return; // idempotent: one request per confirm
    const v = validateActionInput(action, input);
    setErrors(v);
    if (Object.keys(v).length) return;
    busyRef.current = true;
    setBusy(true);
    setApiErr(null);
    try {
      await onSubmit(input);
    } catch (err) {
      setApiErr(describeApiError(err, 'تعذر تنفيذ الإجراء. حاول مجدداً.'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const idp = `act-${action.id.replace(/[^a-z]/gi, '')}`;
  return (
    <Sheet isOpen onClose={busy ? () => {} : onClose} title={action.label}>
      <form className={styles.form} onSubmit={submit} noValidate>
        {action.confirm ? <p className={styles.confirm}>{action.confirm}</p> : null}

        {needs.includes('reason') ? (
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${idp}-reason`}>{action.kind === 'review' ? 'سبب الرفض (يظهر للعميل)' : 'سبب الإلغاء (يظهر للعميل)'}</label>
            <div className={styles.chips} role="group" aria-label="أسباب جاهزة">
              {reasons.map((r) => (
                <button key={r} type="button" className={styles.chip} onClick={() => set('reason', r)}>{r}</button>
              ))}
            </div>
            <textarea
              id={`${idp}-reason`}
              ref={firstRef}
              className={`${styles.textarea} ${errors.reason ? styles.invalid : ''}`}
              value={input.reason}
              maxLength={300}
              onChange={(e) => set('reason', e.target.value)}
              aria-invalid={Boolean(errors.reason)}
              aria-describedby={errors.reason ? `${idp}-reason-err` : undefined}
            />
            {errors.reason ? <p id={`${idp}-reason-err`} className={styles.fieldErr} role="alert">{errors.reason}</p> : null}
          </div>
        ) : null}

        {needs.includes('courier') ? (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${idp}-cn`}>اسم المندوب</label>
              <input id={`${idp}-cn`} className={`${styles.input} ${errors.courierName ? styles.invalid : ''}`} value={input.courierName} onChange={(e) => set('courierName', e.target.value)} aria-invalid={Boolean(errors.courierName)} autoComplete="off" />
              {errors.courierName ? <p className={styles.fieldErr} role="alert">{errors.courierName}</p> : null}
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${idp}-cp`}>هاتف المندوب (اختياري)</label>
              <input id={`${idp}-cp`} className={styles.input} type="tel" inputMode="tel" dir="ltr" value={input.courierPhone} onChange={(e) => set('courierPhone', e.target.value)} autoComplete="off" />
            </div>
          </>
        ) : null}

        {needs.includes('hours') ? (
          <div className={styles.field}>
            <span className={styles.label} id={`${idp}-hp`}>تمديد التثبيت بالساعات</span>
            <div className={styles.chips} role="group" aria-labelledby={`${idp}-hp`}>
              {LOCK_PRESETS.map((h) => (
                <button key={h} type="button" className={styles.chip} aria-pressed={Number(input.hours) === h} aria-label={`تمديد ${formatHoursAr(h)}`} onClick={() => set('hours', h)}>
                  <bdi dir="ltr">+{h}</bdi>
                </button>
              ))}
            </div>
            <label className={styles.label} htmlFor={`${idp}-h`}>عدد ساعات التمديد (من 1 إلى 72)</label>
            <input id={`${idp}-h`} className={`${styles.input} ${errors.hours ? styles.invalid : ''}`} type="number" inputMode="numeric" min="1" max="72" step="1" value={input.hours} onChange={(e) => set('hours', e.target.value)} aria-invalid={Boolean(errors.hours)} />
            {errors.hours ? <p className={styles.fieldErr} role="alert">{errors.hours}</p> : null}
          </div>
        ) : null}

        {apiErr ? (
          <div className={styles.errPanel} role="alert">
            <span>{apiErr.message}</span>
            {apiErr.requestId ? (
              <span className={styles.errRef}>
                رقم المرجع: <bdi>{apiErr.requestId}</bdi>
                <Button type="button" variant="outline" size="sm" onClick={() => copyText(apiErr.requestId)}>
                  <Copy size={14} aria-hidden="true" /> نسخ
                </Button>
              </span>
            ) : null}
          </div>
        ) : null}

        <div className={styles.actions}>
          <Button type="submit" variant={action.tone === 'danger' ? 'danger' : 'primary'} loading={busy}>{action.submitLabel || action.label}</Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>تراجع</Button>
        </div>
      </form>
    </Sheet>
  );
}
