import React from 'react';
import PropTypes from 'prop-types';
import { END_QUICK, endFromQuick, quickEndOf } from './promoLogic';
import styles from '../AdminPromotions.module.css';

/** Start and end of a banner: start defaults to now (set by the form); end has quick chips and a date-time picker. */
export default function EndPicker({ start, end, onStart, onEnd, startError, endError }) {
  const quick = quickEndOf(start, end);
  return (
    <div className={styles.schedule}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="promo-start">يبدأ في (توقيت الخرطوم)</label>
        <input id="promo-start" className={`${styles.input} ${startError ? styles.invalid : ''}`} type="datetime-local" value={start} dir="ltr"
          onChange={(e) => onStart(e.target.value)} aria-invalid={Boolean(startError) || undefined} />
        {startError ? <span className={styles.error} role="alert">{startError}</span> : null}
      </div>
      <div className={styles.field}>
        <span className={styles.label} id="promo-end-label">ينتهي في</span>
        <div className={styles.chips} role="radiogroup" aria-labelledby="promo-end-label">
          {END_QUICK.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={quick === o.value}
              className={`${styles.pick} ${quick === o.value ? styles.pickOn : ''}`} onClick={() => onEnd(endFromQuick(start, o.value))}>
              {o.label}
            </button>
          ))}
        </div>
        <input aria-labelledby="promo-end-label" className={`${styles.input} ${endError ? styles.invalid : ''}`} type="datetime-local" value={end} dir="ltr"
          onChange={(e) => onEnd(e.target.value)} aria-invalid={Boolean(endError) || undefined} />
        {endError ? <span className={styles.error} role="alert">{endError}</span> : <span className={styles.note}>اترك الحقل فارغاً أو اختر «بدون نهاية» ليبقى العرض حتى توقفه.</span>}
      </div>
    </div>
  );
}
EndPicker.propTypes = {
  start: PropTypes.string, end: PropTypes.string, onStart: PropTypes.func.isRequired, onEnd: PropTypes.func.isRequired,
  startError: PropTypes.string, endError: PropTypes.string,
};
EndPicker.defaultProps = { start: '', end: '', startError: '', endError: '' };
