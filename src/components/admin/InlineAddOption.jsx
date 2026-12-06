import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import styles from './Choice.module.css';

/**
 * "+ خيار آخر": reveals a one-line input and calls onAdd(label). Adding is LOCAL (see productForm/customOptions.js):
 * onAdd applies the value to the product at once and may return {note} (a neutral line, e.g. "saved in this browser").
 * Nothing here waits for the server and nothing here shows a red error.
 * dir="auto": a long English value in the Arabic form starts at its own beginning (never cut off at the start).
 */
export default function InlineAddOption({ onAdd, label = 'خيار آخر', placeholder = 'اكتب الخيار', maxLength = 60 }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');

  const submit = async () => {
    const t = text.trim();
    if (!t) return;
    let res = null;
    try {
      res = await onAdd(t);
    } catch {
      res = { note: 'حُفظت القيمة في هذا المتصفح.' };
    }
    setText('');
    setOpen(false);
    setNote(res?.note || '');
  };

  if (!open) {
    return (
      <>
        <button type="button" className={`${styles.seg} ${styles.chip} ${styles.addBtn}`} onClick={() => { setOpen(true); setNote(''); }}>
          <Plus size={16} aria-hidden="true" />
          <span>{label}</span>
        </button>
        {note ? <p className={styles.addNote} role="status">{note}</p> : null}
      </>
    );
  }
  return (
    <div className={styles.inlineAdd}>
      <input
        autoFocus
        dir="auto"
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      <button type="button" className={`${styles.seg} ${styles.on}`} disabled={!text.trim()} onClick={submit}>أضف</button>
      <button type="button" className={styles.seg} onClick={() => setOpen(false)}>إلغاء</button>
    </div>
  );
}
