import React, { useMemo, useRef, useState, useId } from 'react';
import { Plus } from 'lucide-react';
import { uiErrorText } from '../../utils/uiError';
import styles from './Combobox.module.css';

const norm = (s) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

/** Case/diacritic/alef-insensitive substring filter; an empty query returns everything. */
export function filterOptions(options, q) {
  const n = norm(q);
  return n ? options.filter((o) => norm(o.label).includes(n)) : options;
}

/**
 * Searchable single-select with optional inline creation (onCreate(text) -> Promise<option|void>).
 * value = selected option value; the text box shows the selected label until the user types.
 */
export default function Combobox({
  id, options = [], value = '', onChange, onCreate, placeholder = 'ابحث أو اكتب', createLabel = 'إضافة', ariaLabel, invalid = false, disabled = false,
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [q, setQ] = useState(null); // null = show selected label
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [up, setUp] = useState(false);
  const ref = useRef(null);

  const selected = options.find((o) => String(o.value) === String(value));
  const text = q ?? selected?.label ?? '';
  const matches = useMemo(() => filterOptions(options, q ?? ''), [options, q]);
  const exact = options.some((o) => norm(o.label) === norm(q));
  const canCreate = Boolean(onCreate) && Boolean((q ?? '').trim()) && !exact;
  const rows = canCreate ? [...matches, { value: '__create__', label: q.trim(), create: true }] : matches;

  const pick = async (o) => {
    if (!o) return;
    setErr('');
    if (o.create) {
      setBusy(true);
      try {
        const made = await onCreate(o.label);
        if (made?.value !== undefined) onChange?.(String(made.value), made);
        setQ(null);
        setOpen(false);
      } catch (e) {
        setErr(uiErrorText(e, 'تعذرت الإضافة'));
      } finally {
        setBusy(false);
      }
      return;
    }
    onChange?.(String(o.value), o);
    setQ(null);
    setOpen(false);
  };

  const openList = () => {
    const r = ref.current?.getBoundingClientRect?.();
    setUp(Boolean(r) && window.innerHeight - r.bottom < 280 && r.top > 280); // flip when there is no room below
    setOpen(true);
  };
  const optId = (i) => `${uid}-opt-${i}`;
  const pending = q !== null && q.trim() !== '' && !selected && !exact;

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(h + 1, rows.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); pick(rows[hi]); }
    else if (e.key === 'Escape') { setOpen(false); setQ(null); }
  };

  return (
    <div className={styles.wrap} ref={ref}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && rows[hi] ? optId(hi) : undefined}
        enterKeyHint="done"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={styles.input}
        value={text}
        placeholder={placeholder}
        disabled={disabled || busy}
        autoComplete="off"
        onFocus={openList}
        onBlur={() => window.setTimeout(() => { setOpen(false); if (!pending) setQ(null); }, 150)}
        onChange={(e) => { setQ(e.target.value); openList(); setHi(0); if (!e.target.value) onChange?.('', null); }}
        onKeyDown={onKey}
      />
      {open && rows.length > 0 ? (
        <ul id={listId} role="listbox" aria-label={ariaLabel} className={`${styles.list} ${up ? styles.up : ''}`}>
          {rows.map((o, i) => (
            <li
              key={o.value}
              id={optId(i)}
              role="option"
              aria-selected={String(o.value) === String(value)}
              className={`${styles.opt} ${i === hi ? styles.hi : ''} ${o.create ? styles.create : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
            >
              {o.create ? <Plus size={16} aria-hidden="true" /> : null}
              <span>{o.create ? `${createLabel} «${o.label}»` : o.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <span className={styles.srOnly} role="status" aria-live="polite">{open ? `${matches.length} نتيجة` : ''}</span>
      {pending && !open && onCreate ? <p className={styles.err} role="status">«{q.trim()}» غير مضافة بعد. اختر «{createLabel}» من القائمة لحفظها.</p> : null}
      {err ? <p className={styles.err} role="alert">{err}</p> : null}
    </div>
  );
}
