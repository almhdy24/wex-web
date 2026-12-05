import React, { useEffect, useRef, useState } from 'react';
import Button from '../../components/common/Button';
import Sheet from '../../components/common/Sheet';
import useMediaQuery from '../../hooks/useMediaQuery';
import styles from './orders.module.css';

/**
 * Sticky action bar of the order detail. Sits above the mobile tab bar, is safe-area padded and
 * publishes its height as --savebar-h so the page can clear it. Toasts render at the top, never over it.
 */
export default function OrderActionBar({ actions, hint, busy, onAction }) {
  const ref = useRef(null);
  const wide = useMediaQuery('(min-width: 768px)', true);
  const [moreOpen, setMoreOpen] = useState(false);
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
  // Next to 'اعتماد التحويل' the reject stays visible (it is also inside 'خيارات الطلب').
  const inline = !wide && primary?.id === 'review:approve' ? secondary.filter((a) => a.id === 'review:reject') : [];
  if (!primary && secondary.length === 0) return null;
  return (
    <div ref={ref} className={`${styles.bar} stickyBottomBar`} data-action-bar role="region" aria-label="إجراءات الطلب">
      {hint ? <p className={styles.barHint}>{hint}</p> : null}
      <div className={styles.barRow}>
        <div className={styles.barActions}>
          {wide ? secondary.map((a) => (
            <Button key={a.id} variant={a.tone === 'danger' ? 'danger' : 'secondary'} onClick={() => onAction(a)} disabled={busy}>{a.label}</Button>
          )) : (
            <>
              {secondary.length > 0 ? <Button variant="secondary" onClick={() => setMoreOpen(true)} disabled={busy} aria-haspopup="dialog">خيارات الطلب</Button> : null}
              {inline.map((a) => <Button key={a.id} variant="danger" onClick={() => onAction(a)} disabled={busy}>{a.label}</Button>)}
            </>
          )}
          {primary ? <Button variant="primary" onClick={() => onAction(primary)} disabled={busy}>{primary.label}</Button> : null}
        </div>
      </div>
      {!wide ? (
        <Sheet isOpen={moreOpen} onClose={() => setMoreOpen(false)} title="خيارات الطلب">
          <div className={styles.barActions} style={{ flexDirection: 'column', maxInlineSize: 'none' }}>
            {secondary.map((a) => (
              <Button key={a.id} variant={a.tone === 'danger' ? 'danger' : 'secondary'} onClick={() => { setMoreOpen(false); onAction(a); }} disabled={busy}>{a.label}</Button>
            ))}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
