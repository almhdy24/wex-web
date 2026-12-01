import React, { useLayoutEffect, useRef, useState } from 'react';
import Button from '../../components/common/Button';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { relativeTimeAr } from '../../utils/relativeTimeAr';
import { formatKhartoumStamp } from './orderCsv';
import styles from './internalNote.module.css';

export const NOTE_MAX = 1000;
const MAX_GROW_PX = 240;

/**
 * Staff-only note. The textarea starts at 3 rows and grows with the text (no resize handle), the button saves,
 * Ctrl+Enter does not. Saved notes (data.notes, newest first) are listed under the card with author and time.
 * onSave(text) returns a promise; reject shows the server's message (field error for `note` inline).
 */
export default function InternalNoteCard({ notes = [], onSave }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.blockSize = 'auto';
    el.style.blockSize = `${Math.min(el.scrollHeight, MAX_GROW_PX)}px`;
  }, [text]);

  const save = async () => {
    const value = text.trim();
    if (!value || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(value);
      setText('');
    } catch (err) {
      setError(fieldErrors(err).note || describeApiError(err, 'تعذر حفظ الملاحظة.').message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="order-note-title">
      <div className={styles.head}>
        <h2 id="order-note-title" className={styles.title}>ملاحظة داخلية</h2>
        <p id="order-note-help" className={styles.helper}>لا تظهر للعميل</p>
      </div>
      <div className={styles.body}>
        <textarea
          ref={ref}
          id="order-note"
          className={`${styles.textarea} ${error ? styles.invalid : ''}`}
          value={text}
          rows={3}
          maxLength={NOTE_MAX}
          placeholder="اكتب ملاحظة للفريق"
          aria-label="نص الملاحظة"
          aria-describedby="order-note-help"
          aria-invalid={Boolean(error)}
          onChange={(e) => { setText(e.target.value); if (error) setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.preventDefault(); }}
        />
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        <Button type="button" variant="outline" size="sm" onClick={save} loading={saving} disabled={!text.trim()}>حفظ الملاحظة</Button>
      </div>
      {notes.length > 0 ? (
        <ul className={styles.list} aria-label="الملاحظات المحفوظة">
          {notes.map((n) => (
            <li key={n.id} className={styles.note}>
              <p className={styles.noteText}>{n.text}</p>
              <span className={styles.meta}>
                {n.author_name || 'فريق المتجر'} · {relativeTimeAr(n.created_at)} · <bdi dir="ltr">{formatKhartoumStamp(n.created_at)}</bdi>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
