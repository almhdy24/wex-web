import { useEffect, useRef, useState } from 'react';
import { hasUnsaved } from '../../features/undo/unsavedStore';
import ConfirmDialog from './ConfirmDialog';
import styles from './UpdateToast.module.css';

/**
 * Admin PWA: shows a bar when a new service worker is installed and waiting.
 * "حدّث الآن" asks it to take over (SKIP_WAITING) and reloads once it controls the page, but never over
 * unsaved edits: with a dirty form the user is asked first, and an update triggered elsewhere (another
 * tab) only offers a reload button instead of reloading by itself (A43).
 */
export default function UpdateToast() {
  const [waiting, setWaiting] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reloadReady, setReloadReady] = useState(false);
  const userAsked = useRef(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    let cancelled = false;
    let reloading = false;

    const watch = (reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller && !cancelled) setWaiting(w);
        });
      });
    };
    navigator.serviceWorker.getRegistration?.().then((reg) => reg && !cancelled && watch(reg)).catch(() => {});

    const onChange = () => {
      if (reloading) return;
      if (hasUnsaved() && !userAsked.current) { setReloadReady(true); return; }
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
    };
  }, []);

  const applyUpdate = () => {
    userAsked.current = true;
    setConfirmOpen(false);
    waiting?.postMessage({ type: 'SKIP_WAITING' });
  };

  if (reloadReady) {
    return (
      <div className={styles.bar} role="status">
        <span>صدر تحديث للوحة. أعد التحميل بعد حفظ عملك.</span>
        <button type="button" onClick={() => window.location.reload()}>إعادة التحميل</button>
      </div>
    );
  }
  if (!waiting) return null;
  return (
    <>
      <div className={styles.bar} role="status">
        <span>يتوفر إصدار جديد من لوحة الإدارة.</span>
        <button type="button" onClick={() => (hasUnsaved() ? setConfirmOpen(true) : applyUpdate())}>
          حدّث الآن
        </button>
      </div>
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={applyUpdate}
        title="تغييرات غير محفوظة"
        description="يوجد نموذج لم تحفظه. التحديث يعيد تحميل الصفحة وتفقد هذه التغييرات. احفظ عملك أولاً أو حدّث رغم ذلك."
        confirmLabel="حدّث وافقد التغييرات"
        cancelLabel="العودة للحفظ"
        variant="warning"
      />
    </>
  );
}
