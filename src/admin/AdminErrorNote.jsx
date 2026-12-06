import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import styles from './AdminErrorNote.module.css';

/**
 * One admin error: what happened and what to do, the reference id with a copy button, and an optional details line
 * (method, path, status). `error` is the shape of describeAdminError / describeApiError in the admin.
 */
export default function AdminErrorNote({ error, onCopy, tone = 'danger', children }) {
  const [open, setOpen] = useState(false);
  if (!error?.message) return null;
  const copy = (text) => {
    if (onCopy) return onCopy(text);
    try { navigator.clipboard?.writeText?.(text); } catch { /* clipboard unavailable */ }
    return undefined;
  };
  return (
    <div className={`${styles.note} ${tone === 'neutral' ? styles.neutral : styles.danger}`} role={tone === 'neutral' ? 'status' : 'alert'} data-admin-error={error.kind || ''}>
      <p className={styles.msg}>{error.message}</p>
      <div className={styles.meta}>
        {error.requestId ? (
          <span className={styles.ref}>
            رقم المرجع: <bdi dir="ltr">{error.requestId}</bdi>
            <button type="button" className={styles.btn} onClick={() => copy(error.requestId)} aria-label="نسخ رقم المرجع">
              <Copy size={14} aria-hidden="true" /> نسخ
            </button>
          </span>
        ) : null}
        {error.details ? (
          <button type="button" className={styles.btn} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'إخفاء التفاصيل' : 'التفاصيل'}
          </button>
        ) : null}
        {children}
      </div>
      {open && error.details ? <p className={styles.details} dir="ltr">{error.details}</p> : null}
    </div>
  );
}
