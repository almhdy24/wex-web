import React from 'react';
import { Plus, Minus } from 'lucide-react';
import styles from './QtyStepper.module.css';

/**
 * QtyStepper: quantity control with 44px targets. The number is announced as a live value.
 *
 * @param {object} props
 * @param {number} props.value
 * @param {(next: number) => void} props.onChange
 * @param {number} [props.min]
 * @param {number} [props.max]
 * @param {boolean} [props.disabled]
 * @param {string} [props.label] accessible group name
 * @param {string} [props.className]
 */
export default function QtyStepper({ value, onChange, min = 1, max = 10, disabled = false, label = 'الكمية', className = '' }) {
  return (
    <div className={`${styles.stepper} ${className}`.trim()} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.btn}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label="تقليل الكمية"
      >
        <Minus size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <output className={styles.value} aria-live="polite">{value}</output>
      <button
        type="button"
        className={styles.btn}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label="زيادة الكمية"
      >
        <Plus size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
