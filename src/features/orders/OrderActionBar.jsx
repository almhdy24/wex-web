import React, { useEffect, useRef } from 'react';
import Button from '../../components/common/Button';
import styles from './orders.module.css';

/**
 * Sticky action bar of the order detail. Sits above the mobile tab bar, is safe-area padded and
 * publishes its height as --savebar-h so the page can clear it. Toasts render at the top, never over it.
 */
export default function OrderActionBar({ actions, hint, busy, onAction }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const apply = () => document.documentElement.style.setProperty('--savebar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--savebar-h'); };
  }, []);
  const { primary, secondary = [] } = actions;
  if (!primary && secondary.length === 0) return null;
  return (
    <div ref={ref} className={`${styles.bar} stickyBottomBar`} role="region" aria-label="إجراءات الطلب">
      {hint ? <p className={styles.barHint}>{hint}</p> : null}
      <div className={styles.barRow}>
        <div className={styles.barActions}>
          {secondary.map((a) => (
            <Button key={a.id} variant={a.tone === 'danger' ? 'danger' : 'secondary'} onClick={() => onAction(a)} disabled={busy}>{a.label}</Button>
          ))}
          {primary ? <Button variant="primary" onClick={() => onAction(primary)} disabled={busy}>{primary.label}</Button> : null}
        </div>
      </div>
    </div>
  );
}
