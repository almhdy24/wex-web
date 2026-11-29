import { useEffect, useState } from 'react';
import styles from './UpdateToast.module.css';

/**
 * Admin PWA: shows a bar when a new service worker is installed and waiting.
 * "تحديث" asks it to take over (SKIP_WAITING) and reloads once it controls the page.
 */
export default function UpdateToast() {
  const [waiting, setWaiting] = useState(null);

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
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div className={styles.bar} role="status">
      <span>يتوفر إصدار جديد من لوحة الإدارة.</span>
      <button type="button" onClick={() => waiting.postMessage({ type: 'SKIP_WAITING' })}>
        حدّث الآن
      </button>
    </div>
  );
}
