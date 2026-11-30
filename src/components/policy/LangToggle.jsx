import React from 'react';
import { POLICY_UI } from '../../content/policies/ui';
import styles from './Policy.module.css';

/** Visible Arabic/English switch for the policy pages. */
export default function LangToggle({ lang, onChange }) {
  return (
    <div className={styles.langToggle} role="group" aria-label={POLICY_UI[lang].langLabel}>
      <button type="button" lang="ar" className={styles.langBtn} aria-pressed={lang === 'ar'} onClick={() => onChange('ar')}>العربية</button>
      <button type="button" lang="en" className={styles.langBtn} aria-pressed={lang === 'en'} onClick={() => onChange('en')}>English</button>
    </div>
  );
}
