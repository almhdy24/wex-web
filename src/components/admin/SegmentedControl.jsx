import React from 'react';
import { handleRovingKey } from './roving';
import styles from './Choice.module.css';

/**
 * Single-choice segmented control (role=radiogroup). Wraps onto several rows instead of overflowing,
 * every segment is a 44px touch target. Clicking the active segment clears it when `clearable`.
 */
export default function SegmentedControl({ options = [], value, onChange, ariaLabel, id, clearable = false, invalid = false, latin = false }) {
  const cur = value === undefined || value === null ? '' : String(value);
  const onKey = (e, i) => handleRovingKey(e, i, options.length, (n) => onChange?.(String(options[n].value)));
  return (
    <div id={id} role="radiogroup" aria-label={ariaLabel} aria-invalid={invalid || undefined} className={styles.group}>
      {options.map((o, i) => {
        const on = cur === String(o.value);
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (!cur && i === 0) ? 0 : -1}
            className={`${styles.seg} ${on ? styles.on : ''} ${latin ? styles.latin : ''}`}
            onClick={() => onChange?.(on && clearable ? '' : String(o.value))}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
