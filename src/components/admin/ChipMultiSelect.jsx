import React from 'react';
import { Check } from 'lucide-react';
import { toggleMulti } from '../../pages/admin/productForm/specModel';
import styles from './Choice.module.css';

/**
 * Multi-choice chips: every option is independently selectable (aria-pressed) and the value is an array.
 * `children` is rendered after the chips (inline "other option" controls).
 */
export default function ChipMultiSelect({ options = [], value = [], onChange, ariaLabel, id, invalid = false, children }) {
  const list = Array.isArray(value) ? value.map(String) : [];
  const order = options.map((o) => String(o.value));
  return (
    <div id={id} role="group" aria-label={ariaLabel} aria-invalid={invalid || undefined} className={styles.group}>
      {options.map((o) => {
        const on = list.includes(String(o.value));
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            className={`${styles.seg} ${styles.chip} ${on ? styles.on : ''}`}
            onClick={() => onChange?.(toggleMulti(list, o.value, order))}
          >
            {on ? <Check size={16} aria-hidden="true" /> : null}
            <span>{o.label}</span>
          </button>
        );
      })}
      {children}
    </div>
  );
}
