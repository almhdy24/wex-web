import React, { useEffect, useRef, useState } from 'react';
import Sheet from '../../components/common/Sheet';
import Button from '../../components/common/Button';
import ImageViewer from '../../components/admin/ImageViewer';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { formatSdg } from '../../utils/formatters';
import { REJECT_REASON_CODES, REJECT_TEXT_MAX, validateReject } from './orderLogic';
import styles from './orders.module.css';
import sheetStyles from './transferSheets.module.css';

/** The approve button stays disabled this long after the sheet opens (no accidental tap-through). */
export const APPROVE_ARM_MS = 1000;

function ErrorBlock({ apiErr }) {
  if (!apiErr) return null;
  return (
    <div className={styles.errPanel} role="alert">
      <span>{apiErr.message}</span>
      {apiErr.requestId ? <span className={styles.errRef}>رقم المرجع: <bdi>{apiErr.requestId}</bdi></span> : null}
    </div>
  );
}

/**
 * Confirmation before a transfer is approved: order number, amount, sender and receiving bank, the receipt.
 * onConfirm() returns a promise; resolve closes (the caller), reject keeps the sheet open with the server's error.
 */
export function ApproveTransferSheet({ order, proof, image = {}, onRetryImage, onClose, onConfirm }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiErr, setApiErr] = useState(null);
  const [ack, setAck] = useState(false);
  const [zoom, setZoom] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    setArmed(false);
    const t = setTimeout(() => setArmed(true), APPROVE_ARM_MS);
    return () => clearTimeout(t);
  }, []);

  const needsAck = image.failed && !image.url;
  const submit = async () => {
    if (lock.current || !armed || (needsAck && !ack)) return;
    lock.current = true;
    setBusy(true);
    setApiErr(null);
    try {
      await onConfirm();
    } catch (err) {
      setApiErr(describeApiError(err, 'تعذر اعتماد التحويل. حاول مجدداً.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const bank = order?.bank_details?.bank_name;
  return (
    <>
      <Sheet isOpen onClose={busy ? () => {} : onClose} title="اعتماد التحويل">
        <div className={styles.form}>
          <p className={styles.confirm}>سيتم تأكيد الطلب وإشعار العميل. راجع البيانات قبل الاعتماد.</p>
          <dl className={sheetStyles.facts}>
            <div><dt>رقم الطلب</dt><dd><bdi dir="ltr">{order?.order_number}</bdi></dd></div>
            <div><dt>المبلغ</dt><dd className={sheetStyles.moneyValue}>{formatSdg(order?.total_sdg)}</dd></div>
            <div><dt>اسم المرسل</dt><dd>{proof?.sender_name || '—'}</dd></div>
            <div><dt>رقم العملية</dt><dd><bdi dir="ltr">{proof?.reference_number || '—'}</bdi></dd></div>
            {bank ? <div><dt>الحساب المستلم</dt><dd>{bank}</dd></div> : null}
          </dl>
          {image.url ? (
            <button type="button" className={sheetStyles.thumb} onClick={() => setZoom(true)} aria-label="تكبير صورة الإشعار">
              <img src={image.url} alt="إشعار التحويل" className={sheetStyles.thumbImg} />
              <span className={sheetStyles.thumbHint}>اضغط للتكبير</span>
            </button>
          ) : image.loading ? (
            <p className={styles.confirm}>جارٍ تحميل صورة الإشعار.</p>
          ) : (
            <div className={styles.errPanel} role="alert">
              <span>تعذر عرض الصورة.</span>
              {onRetryImage ? <Button type="button" variant="outline" size="sm" onClick={onRetryImage}>إعادة المحاولة</Button> : null}
              <label className={sheetStyles.ack}>
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                <span>أؤكد أنني تحققت من التحويل بطريقة أخرى دون الصورة</span>
              </label>
            </div>
          )}
          <ErrorBlock apiErr={apiErr} />
          <div className={styles.actions}>
            <Button type="button" variant="primary" onClick={submit} loading={busy} disabled={!armed || (needsAck && !ack)}>اعتمد التحويل</Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>رجوع</Button>
          </div>
        </div>
      </Sheet>
      {zoom && image.url ? (
        <Sheet isOpen elevated onClose={() => setZoom(false)} title="صورة الإشعار">
          <ImageViewer src={image.url} alt="صورة إشعار التحويل" />
        </Sheet>
      ) : null}
    </>
  );
}

/** Reject a transfer: a reason chip (required), free text for 'other' (required, max 300), the server's 422 inline. */
export function RejectTransferSheet({ order, onClose, onConfirm }) {
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState({});
  const [apiErr, setApiErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const submit = async (e) => {
    e?.preventDefault();
    if (lock.current) return;
    const v = validateReject({ code, text });
    setErrors(v);
    if (Object.keys(v).length) return;
    lock.current = true;
    setBusy(true);
    setApiErr(null);
    try {
      await onConfirm({ reason_code: code, reason_text: text.trim() || undefined });
    } catch (err) {
      const f = fieldErrors(err);
      setErrors(f);
      setApiErr(Object.keys(f).length ? null : describeApiError(err, 'تعذر رفض التحويل. حاول مجدداً.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <Sheet isOpen onClose={busy ? () => {} : onClose} title="رفض التحويل">
      <form className={styles.form} onSubmit={submit} noValidate>
        <p className={styles.confirm}>يُبلَّغ العميل بالسبب ويرفع إشعاراً جديداً. الطلب <bdi dir="ltr">{order?.order_number}</bdi>.</p>
        <div className={styles.field}>
          <span className={styles.label} id="rej-code">سبب الرفض</span>
          <div className={styles.chips} role="group" aria-labelledby="rej-code">
            {REJECT_REASON_CODES.map((r) => (
              <button key={r.code} type="button" className={styles.chip} aria-pressed={code === r.code} data-selected={code === r.code || undefined} onClick={() => { setCode(r.code); setErrors((p) => ({ ...p, reason_code: undefined })); }}>
                {r.label}
              </button>
            ))}
          </div>
          {errors.reason_code ? <p className={styles.fieldErr} role="alert">{errors.reason_code}</p> : null}
        </div>
        {code === 'other' ? (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="rej-text">اكتب السبب (يظهر للعميل)</label>
            <textarea id="rej-text" className={`${styles.textarea} ${errors.reason_text ? styles.invalid : ''}`} value={text} maxLength={REJECT_TEXT_MAX} onChange={(e) => setText(e.target.value)} aria-invalid={Boolean(errors.reason_text)} />
            {errors.reason_text ? <p className={styles.fieldErr} role="alert">{errors.reason_text}</p> : null}
          </div>
        ) : null}
        <ErrorBlock apiErr={apiErr} />
        <div className={styles.actions}>
          <Button type="submit" variant="danger" loading={busy}>ارفض التحويل</Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>رجوع</Button>
        </div>
      </form>
    </Sheet>
  );
}
