import React from 'react';
import { clampPercent, diskMessage, diskState } from './hostingLogic';
import styles from './hosting.module.css';

/** Percent bar with a text state (never colour alone). */
export default function StorageMeter({ label, usedText, limitText, percent, state, showMessage = true }) {
  const p = clampPercent(percent);
  const st = diskState(percent, state);
  const msg = showMessage ? diskMessage(st) : '';
  return (
    <div className={styles.sec}>
      <div className={styles.line}>
        <span>{label}</span>
        <span><span className={styles.num}>{usedText}</span>{limitText ? <> من <span className={styles.num}>{limitText}</span></> : null} ({Math.round(p)}%)</span>
      </div>
      <div className={styles.meter} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)} aria-valuetext={`${Math.round(p)}%`}>
        <div className={`${styles.fill} ${st === 'warning' ? styles.fillWarning : st === 'blocked' ? styles.fillBlocked : ''}`} style={{ inlineSize: `${p}%` }} />
      </div>
      {msg ? <p className={`${styles.alert} ${st === 'blocked' ? styles.alertBlocked : styles.alertWarning}`} role={st === 'blocked' ? 'alert' : 'status'}>{msg}</p> : null}
    </div>
  );
}
