import React from 'react';
import styles from './ProductForm.module.css';

/** One always-open section of the single-page form (anchor target of the section nav). */
export default function FormSection({ id, title, subtitle, children, invalid = false }) {
  return (
    <section id={`sec-${id}`} className={`${styles.section} ${invalid ? styles.sectionInvalid : ''}`} aria-labelledby={`sec-${id}-h`}>
      <header className={styles.sectionHead}>
        <h2 id={`sec-${id}-h`} className={styles.sectionTitle}>{title}</h2>
        {subtitle ? <p className={styles.sectionSub}>{subtitle}</p> : null}
      </header>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}
