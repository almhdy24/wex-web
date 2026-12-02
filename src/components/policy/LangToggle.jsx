import React from 'react';
import { PAGE_UI } from './pageUi';
import styles from './Policy.module.css';

/** Visible Arabic/English switch for the store pages (shown only when the page has English text). */
export default function LangToggle({ lang, onChange }) {
  return (
    <div className={styles.langToggle} role="group" aria-label={PAGE_UI[lang].langLabel}>
      <button type="button" lang="ar" className={styles.langBtn} aria-pressed={lang === 'ar'} onClick={() => onChange('ar')}>العربية</button>
      <button type="button" lang="en" className={styles.langBtn} aria-pressed={lang === 'en'} onClick={() => onChange('en')}>English</button>
    </div>
  );
}
