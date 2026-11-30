import React, { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import styles from './inlinePrice.module.css';

/**
 * Click-to-edit number. Enter or blur saves, Escape cancels. onSave(raw) resolves '' on success or
 * an error message (shown inline, the editor stays open so nothing is lost).
 */
export default function InlinePrice({ value, display, label, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const skipBlur = useRef(false);

  useEffect(() => { if (editing) ref.current?.select(); }, [editing]);

  const open = () => { setDraft(String(value ?? '')); setErr(''); setBusy(false); skipBlur.current = false; setEditing(true); };
  const cancel = () => { skipBlur.current = true; setEditing(false); setErr(''); };
  const commit = async () => {
    if (busy) return;
    setBusy(true);
    const msg = await onSave(draft);
    setBusy(false);
    if (msg) setErr(msg);
    else setEditing(false);
  };

  if (!editing) {
    return (
      <button type="button" className={styles.show} onClick={open} aria-label={`تعديل ${label}`}>
        <span className={styles.num}>{display}</span>
        <Pencil size={13} aria-hidden="true" />
      </button>
    );
  }
  return (
    <span className={styles.wrap}>
      <input
        ref={ref}
        className={`${styles.input} ${err ? styles.bad : ''}`}
        inputMode="numeric"
        dir="ltr"
        value={draft}
        aria-label={label}
        aria-invalid={Boolean(err)}
        disabled={busy}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        }}
        onBlur={() => { if (skipBlur.current) { skipBlur.current = false; return; } if (!err) commit(); }}
      />
      {err ? <span className={styles.err} role="alert">{err}</span> : null}
    </span>
  );
}
