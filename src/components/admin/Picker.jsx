import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { uiErrorText } from '../../utils/uiError';
import { pushLayer, popLayer, isTopLayer } from '../../utils/layerStack';
import { matchOption } from '../../utils/specNormalize';
import choice from './Choice.module.css';
import styles from './Picker.module.css';

const norm = (s) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

/** Case/diacritic/alef-insensitive substring filter; an empty query returns everything. */
export function filterOptions(options, q) {
  const n = norm(q);
  return n ? options.filter((o) => norm(o.label).includes(n)) : options;
}

export const PICKER_OTHER = 'other';
/** Up to this many options the picker shows chips. */
export const CHIP_MAX = 8;
/** Above CHIP_MAX and up to this many: a native select (no keyboard). More than this: a searchable bottom sheet. */
export const SELECT_MAX = 30;

/**
 * The single admin picker. It never opens from a text input: chips up to 8 options, a native select up to 30, and a
 * button + bottom sheet (search box, scrolling list) above that or when new options can be created, so it works the same
 * in an installed PWA and a Chrome tab on Android. A choice field never shows a text input.
 * - value: selected option value. A saved value that is not in `options` is shown as the current selection (never an error).
 * - allowOther: adds an "other" entry that reveals a text box (otherText / onOtherText).
 * - onCreate(text) -> Promise<{value,label}|void>: sheet offers to add the typed text as a new option.
 */
export default function Picker({
  options = [], value = '', onChange, id, ariaLabel, invalid = false, disabled = false, clearable = false,
  placeholder = 'اختر', searchPlaceholder = 'ابحث', allowOther = false, otherLabel = 'أخرى', otherText = '', onOtherText,
  otherPlaceholder = 'اكتب القيمة', otherId, otherInvalid = false, onCreate, createLabel = 'إضافة', emptyText = 'لا توجد نتيجة. جرّب كلمة أخرى.',
}) {
  const cur = value === undefined || value === null ? '' : String(value);
  const known = options.some((o) => String(o.value) === cur);
  // a typed/legacy value ("32GB") that stands for an option is shown as that option; an unknown one is its own entry
  const mapped = cur && cur !== PICKER_OTHER && !known ? matchOption(options, cur) : null;
  const selectedValue = mapped ?? cur;
  const legacy = cur && cur !== PICKER_OTHER && !known && mapped === null ? [{ value: cur, label: cur, legacy: true }] : [];
  const all = useMemo(() => [...legacy, ...options], [legacy.length ? cur : '', options]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = all.find((o) => String(o.value) === selectedValue);
  const useSheet = options.length > SELECT_MAX || Boolean(onCreate); // adding an option needs the sheet's search box
  const useSelect = !useSheet && options.length > CHIP_MAX;

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const trigger = useRef(null);
  const sheet = useRef(null);
  const token = useRef({});

  const choose = (o) => {
    onChange?.(String(o.value), o);
    setOpen(false);
  };
  const clear = () => onChange?.('', null);
  const close = () => { setOpen(false); setQ(''); setErr(''); };

  useEffect(() => {
    if (!open) return undefined;
    const t = token.current;
    pushLayer(t);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const returnTo = trigger.current;
    sheet.current?.focus({ preventScroll: true }); // focus the dialog itself: no keyboard until the person taps search
    const onKey = (e) => { if (e.key === 'Escape' && isTopLayer(t)) close(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      popLayer(t);
      returnTo?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const matches = useMemo(() => filterOptions(all, q), [all, q]);
  const typed = q.trim();
  const exact = all.some((o) => norm(o.label) === norm(typed));
  const canCreate = Boolean(onCreate) && typed !== '' && !exact;

  const create = async () => {
    setBusy(true);
    setErr('');
    try {
      const made = await onCreate(typed);
      if (made?.value !== undefined) { onChange?.(String(made.value), made); close(); }
    } catch (e) {
      setErr(uiErrorText(e, 'تعذرت الإضافة. جرّب مرة أخرى'));
    } finally {
      setBusy(false);
    }
  };

  const otherOn = allowOther && cur === PICKER_OTHER;
  const otherInput = otherOn ? (
    <input
      id={otherId || (id ? `${id}-other` : undefined)}
      aria-invalid={otherInvalid || undefined}
      className={styles.otherInput}
      dir="auto"
      maxLength={80}
      autoComplete="off"
      enterKeyHint="done"
      placeholder={otherPlaceholder}
      aria-label={`${ariaLabel || ''}: قيمة أخرى`.trim()}
      value={otherText}
      onChange={(e) => onOtherText?.(e.target.value)}
    />
  ) : null;

  if (useSelect) {
    return (
      <div className={styles.wrap}>
        <select
          id={id}
          className={`${styles.native} ${invalid ? styles.invalid : ''}`}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          value={cur === PICKER_OTHER && allowOther ? PICKER_OTHER : selectedValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '') clear();
            else onChange?.(v, all.find((o) => String(o.value) === v) || { value: v, label: otherLabel });
          }}
        >
          <option value="">{placeholder}</option>
          {all.map((o) => <option key={o.value} value={String(o.value)}>{o.label}</option>)}
          {allowOther ? <option value={PICKER_OTHER}>{otherLabel}</option> : null}
        </select>
        {otherInput}
      </div>
    );
  }

  if (!useSheet) {
    const chips = allowOther ? [...all, { value: PICKER_OTHER, label: otherLabel }] : all;
    return (
      <div className={styles.wrap}>
        <div id={id} role="radiogroup" aria-label={ariaLabel} aria-invalid={invalid || undefined} className={choice.group}>
          {chips.map((o) => {
            const on = selectedValue === String(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                className={`${choice.seg} ${choice.chip} ${on ? choice.on : ''}`}
                onClick={() => (on && clearable ? clear() : onChange?.(String(o.value), o))}
              >
                {on ? <Check size={16} aria-hidden="true" /> : null}
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
        {otherInput}
      </div>
    );
  }

  const rows = allowOther && !typed ? [...matches, { value: PICKER_OTHER, label: otherLabel, other: true }] : matches;
  const triggerLabel = cur === PICKER_OTHER ? (otherText || otherLabel) : selected?.label;
  return (
    <div className={styles.wrap}>
      <div className={styles.triggerRow}>
        <button
          ref={trigger}
          id={id}
          type="button"
          className={`${styles.trigger} ${invalid ? styles.invalid : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-label={ariaLabel ? `${ariaLabel}: ${triggerLabel || placeholder}` : undefined}
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          <span className={triggerLabel ? styles.val : styles.ph}>{triggerLabel || placeholder}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        {clearable && cur ? <button type="button" className={styles.clear} aria-label="مسح الاختيار" onClick={clear}><X size={16} aria-hidden="true" /></button> : null}
      </div>
      {otherInput}
      {open ? createPortal(
        <div className={styles.layer} dir="rtl">
          <div className={styles.backdrop} data-testid="picker-backdrop" onClick={close} />
          <div ref={sheet} role="dialog" aria-modal="true" aria-label={ariaLabel || placeholder} tabIndex={-1} className={styles.sheet}>
            <div className={styles.head}>
              <strong className={styles.title}>{ariaLabel || placeholder}</strong>
              <button type="button" className={styles.close} aria-label="إغلاق" onClick={close}><X size={18} aria-hidden="true" /></button>
            </div>
            <div className={styles.searchRow}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                className={styles.search}
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                autoComplete="off"
                enterKeyHint="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <ul role="listbox" aria-label={ariaLabel} className={styles.list}>
              {rows.map((o) => {
                const on = selectedValue === String(o.value);
                return (
                  <li key={o.value} role="option" aria-selected={on} className={styles.optItem}>
                    <button type="button" className={`${styles.opt} ${on ? styles.on : ''}`} onClick={() => choose(o)}>
                      <span>{o.label}</span>
                      {on ? <Check size={16} aria-hidden="true" /> : null}
                    </button>
                  </li>
                );
              })}
              {canCreate ? (
                <li role="option" aria-selected="false" className={styles.optItem}>
                  <button type="button" className={`${styles.opt} ${styles.create}`} disabled={busy} onClick={create}>
                    <Plus size={16} aria-hidden="true" />
                    <span>{createLabel} «{typed}»</span>
                  </button>
                </li>
              ) : null}
            </ul>
            {!rows.length && !canCreate ? <p className={styles.empty} role="status">{emptyText}</p> : null}
            {err ? <p className={styles.err} role="alert">{err}</p> : null}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
