import React from 'react';
import { fieldDomId } from './SpecFieldRenderer';
import styles from './SpecFields.module.css';

/** Label + control + error/help wrapper for the non-schema fields; `name` is the API field name. */
export default function FormField({ name, label, required, error, help, warn, children }) {
  return (
    <div id={`field-${fieldDomId(name)}`} className={`${styles.field} ${error ? styles.invalid : ''}`} data-field={name}>
      <span className={styles.label}>
        {label}
        {required ? <span className={styles.req} aria-hidden="true">*</span> : null}
      </span>
      {children}
      {error ? <span className={styles.error} role="alert">{error}</span> : warn ? <span className={styles.help}>{warn}</span> : help ? <span className={styles.help}>{help}</span> : null}
    </div>
  );
}
