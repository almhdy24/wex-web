import React, { useEffect, useRef } from 'react';
import { Copy, X } from 'lucide-react';
import Button from '../../../components/common/Button';
import { missingSummary } from '../../../utils/formValidation';
import styles from './SaveBar.module.css';

/**
 * Sticky bottom action bar. `.stickyBottomBar` sits above the mobile tab bar (offset var) and is safe-area padded;
 * toasts render at the top so they never cover it. The persistent error panel lives INSIDE the bar.
 */
export default function SaveBar({ dirty, saving, savedAt, autosaveNote, error, onCopyRef, onDismissError, onDraft, draftLabel = 'حفظ كمسودة', onPublish, publishLabel, errorAction, missing = [], onMissing }) {
  const ref = useRef(null);
  // publish the bar height so page padding always clears it (error panel, text scale, wrapped buttons)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const apply = () => document.documentElement.style.setProperty('--savebar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--savebar-h'); };
  }, []);
  return (
    <div ref={ref} className={`${styles.stickyBottomBar} stickyBottomBar`} data-action-bar role="region" aria-label="إجراءات الحفظ">
      {error ? (
        <div className={styles.error} role="alert">
          <p className={styles.errMsg}>{error.message}</p>
          <div className={styles.errActions}>
            {error.requestId ? (
              <button type="button" className={styles.errBtn} onClick={() => onCopyRef(error.requestId)}>
                <Copy size={14} aria-hidden="true" /> نسخ رقم المرجع
              </button>
            ) : null}
            {errorAction ? <button type="button" className={styles.errBtn} onClick={errorAction.onClick}>{errorAction.label}</button> : null}
            <button type="button" className={styles.errBtn} aria-label="إغلاق" onClick={onDismissError}><X size={14} aria-hidden="true" /></button>
          </div>
        </div>
      ) : null}
      {missing.length ? (
        <button type="button" className={styles.missing} aria-label={`${missingSummary(missing.length)}. المس للانتقال إلى أول حقل`} onClick={() => onMissing?.(missing)}>
          {missingSummary(missing.length)}
        </button>
      ) : null}
      <div className={styles.row}>
        <span className={styles.status} aria-live="polite">
          {dirty ? <><span className={styles.dot} aria-hidden="true" /> غير محفوظ</> : savedAt ? `حُفظ ${savedAt}` : ''}
          {autosaveNote ? <span className={styles.note}> · {autosaveNote}</span> : null}
        </span>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onDraft} disabled={saving}>{draftLabel}</Button>
          <Button variant="primary" onClick={onPublish} loading={saving}>{publishLabel}</Button>
        </div>
      </div>
    </div>
  );
}
