import React, { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { undoStore } from './undoStore';
import { useToast } from '../../context/ToastContext';
import styles from './undo.module.css';

/** Shows the newest undo entry; the timer pauses while hovered or focused. Mounted once in AdminLayout. */
export default function UndoBar() {
  const { success, apiError } = useToast();
  const [list, setList] = useState(undoStore.list());
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  useEffect(() => undoStore.subscribe(setList), []);
  const current = list[list.length - 1] || null;

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!current || paused || busy) return undefined;
    timer.current = window.setTimeout(() => undoStore.remove(current.id), current.ttlMs);
    return () => window.clearTimeout(timer.current);
  }, [current, paused, busy]);

  if (!current) return null;
  const doUndo = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await current.run();
      undoStore.remove(current.id);
      if (res && res.failed) apiError(null, `أُلغي بعض التغييرات فقط. تعذر إلغاء ${res.failed} عناصر.`);
      else success('أُلغي التغيير.');
    } catch (e) {
      undoStore.remove(current.id);
      apiError(e, 'تعذر التراجع. حدّث الصفحة وتحقق من الحالة.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={styles.bar} role="status" aria-live="polite" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <span className={styles.text}>{current.label}{list.length > 1 ? ` (+${list.length - 1})` : ''}</span>
      <button type="button" className={styles.btn} onClick={doUndo} disabled={busy}>
        <Undo2 size={16} aria-hidden="true" />
        <span>تراجع</span>
      </button>
    </div>
  );
}
