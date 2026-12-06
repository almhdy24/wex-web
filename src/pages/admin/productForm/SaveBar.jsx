import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import Button from '../../../components/common/Button';
import AdminErrorNote from '../../../admin/AdminErrorNote';
import { missingSummary } from '../../../utils/formValidation';
import styles from './SaveBar.module.css';

const STATE_TEXT = { published: 'منشور', hidden: 'مخفي عن المتجر', draft: 'مسودة', new: 'جهاز جديد' };

/**
 * Sticky bottom action bar: ONE compact row (about 64 px plus the safe area): state text, a "more" menu with the
 * secondary action (save as draft, or hide from the store behind a confirm), and the primary Save.
 * The state text says what the product is now (published / hidden / draft) and whether edits are unsaved; after a
 * Publish attempt it becomes the "N fields missing" button. An error appears above the row only while there is one.
 * `.stickyBottomBar` sits above the mobile tab bar and is never hidden (keyboard: admin.css moves it above it).
 */
export default function SaveBar({ dirty, saving, savedAt, autosaveNote, error, onCopyRef, onDismissError, onDraft, draftLabel = 'حفظ كمسودة', onPublish, publishLabel, errorAction, missing = [], onMissing, state = 'new' }) {
  const ref = useRef(null);
  const [menu, setMenu] = useState(false);
  // publish the bar height so page padding always clears it (error panel, text scale)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const apply = () => document.documentElement.style.setProperty('--savebar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--savebar-h'); };
  }, []);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current?.contains(e.target))) setMenu(false); };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close); };
  }, [menu]);

  const stateText = STATE_TEXT[state] || STATE_TEXT.new;
  const tail = dirty ? 'غير محفوظ' : savedAt ? `حُفظ ${savedAt}` : '';
  return (
    <div ref={ref} className={`${styles.stickyBottomBar} stickyBottomBar`} data-action-bar data-state={state} role="region" aria-label="إجراءات الحفظ">
      {error ? (
        <div className={styles.errorWrap}>
          <AdminErrorNote error={error} onCopy={onCopyRef} tone={error.kind === 'network' || error.kind === 'offline' ? 'neutral' : 'danger'}>
            {errorAction ? <button type="button" className={styles.errBtn} onClick={errorAction.onClick}>{errorAction.label}</button> : null}
            <button type="button" className={styles.errBtn} onClick={onDismissError}>إغلاق</button>
          </AdminErrorNote>
        </div>
      ) : null}
      <div className={styles.row}>
        {missing.length ? (
          <button type="button" className={styles.missing} aria-label={`${missingSummary(missing.length)}. المس للانتقال إلى أول حقل`} onClick={() => onMissing?.(missing)}>
            {missingSummary(missing.length)}
          </button>
        ) : (
          <span className={styles.status} aria-live="polite" data-testid="savebar-state">
            {dirty ? <span className={styles.dot} aria-hidden="true" /> : null}
            <span className={styles.stateText}>{stateText}{tail ? ` · ${tail}` : ''}</span>
            {autosaveNote ? <span className={styles.note}>{autosaveNote}</span> : null}
          </span>
        )}
        <div className={styles.actions}>
          <div className={styles.menuWrap}>
            <button type="button" className={styles.moreBtn} aria-haspopup="menu" aria-expanded={menu} aria-label="إجراءات أخرى" disabled={saving} onClick={() => setMenu((v) => !v)}>
              <MoreHorizontal size={20} aria-hidden="true" />
            </button>
            {menu ? (
              <div className={styles.menu} role="menu">
                <button type="button" role="menuitem" className={styles.menuItem} onClick={() => { setMenu(false); onDraft?.(); }}>{draftLabel}</button>
              </div>
            ) : null}
          </div>
          <Button variant="primary" className={styles.primary} onClick={onPublish} loading={saving}>{publishLabel}</Button>
        </div>
      </div>
    </div>
  );
}
