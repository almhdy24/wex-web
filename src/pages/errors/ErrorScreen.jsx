import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyText } from '../../utils/apiToast';
import styles from './ErrorScreen.module.css';

/**
 * Shared layout of the 404 / 500 / offline pages: one icon, one title, one sentence, ONE action.
 * 5xx pages pass requestId, which is shown with a copy button so support can find the log entry.
 *
 * @param {object} props
 * @param {React.ElementType} props.icon
 * @param {string} props.title
 * @param {string} props.message
 * @param {React.ReactNode} props.action a single Button or link
 * @param {string|null} [props.requestId]
 * @param {string} [props.code] short status label such as "404", shown small above the title
 */
export default function ErrorScreen({ icon: Icon, title, message, action, requestId = null, code = '' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText(requestId);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className={styles.wrapper} aria-labelledby="error-screen-title">
      <div className={styles.iconBox} aria-hidden="true">
        <Icon size={40} strokeWidth={1.6} />
      </div>
      {code && <p className={styles.code} dir="ltr">{code}</p>}
      <h1 id="error-screen-title" className={styles.title}>{title}</h1>
      <p className={styles.message}>{message}</p>
      <div className={styles.action}>{action}</div>
      {requestId && (
        <div className={styles.reference}>
          <span className={styles.referenceLabel}>رقم المرجع</span>
          <bdi dir="ltr" className={styles.referenceValue}>{requestId}</bdi>
          <button type="button" className={styles.copyBtn} onClick={handleCopy} aria-label="نسخ رقم المرجع">
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
          </button>
        </div>
      )}
    </section>
  );
}
