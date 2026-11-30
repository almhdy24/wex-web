import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { uiErrorText } from '../../utils/uiError';
import styles from './Choice.module.css';

/**
 * "+ خيار آخر": reveals a one-line input and calls onAdd(label) (async, may reject with a message).
 * The caller persists the option (POST /admin/spec-fields/{id}/options) and selects it.
 */
export default function InlineAddOption({ onAdd, label = 'خيار آخر', placeholder = 'اكتب الخيار', maxLength = 60 }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setErr('');
    try {
      await onAdd(t);
      setText('');
      setOpen(false);
    } catch (e) {
      setErr(uiErrorText(e, 'تعذرت إضافة الخيار'));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" className={`${styles.seg} ${styles.chip} ${styles.addBtn}`} onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }
  return (
    <div className={styles.inlineAdd}>
      <input
        autoFocus
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      <button type="button" className={`${styles.seg} ${styles.on}`} disabled={busy || !text.trim()} onClick={submit}>
        {busy ? 'جارٍ الإضافة...' : 'أضف'}
      </button>
      <button type="button" className={styles.seg} onClick={() => { setOpen(false); setErr(''); }}>إلغاء</button>
      {err ? <p className={styles.addError} role="alert">{err}</p> : null}
    </div>
  );
}
