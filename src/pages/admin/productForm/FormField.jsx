import React from 'react';
import { fieldDomId } from './SpecFieldRenderer';
import styles from './SpecFields.module.css';
import form from './ProductForm.module.css';

/**
 * Label + control + error/help wrapper for the non-schema fields; `name` is the API field name.
 * The label is a real <label for>, host-element controls get aria-required / aria-invalid / aria-describedby.
 */
export default function FormField({ name, label, required, error, help, warn, confirm, children }) {
  const dom = fieldDomId(name);
  const noteId = `note-${dom}`;
  const note = error || warn || help;
  const child = React.isValidElement(children) && typeof children.type === 'string'
    ? React.cloneElement(children, {
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? noteId : undefined,
      })
    : children;
  return (
    <div id={`field-${dom}`} className={`${styles.field} ${error ? styles.invalid : ''} ${confirm ? form.confirm : ''}`} data-field={name} data-confirm={confirm ? 'true' : undefined}>
      <label htmlFor={dom} className={styles.label}>
        {label}
        {required ? <span className={styles.req} aria-hidden="true">*</span> : null}
      </label>
      {child}
      {confirm && !error ? <span className={form.confirmNote}>{confirm}</span> : null}
      {note ? <span id={noteId} className={error ? styles.error : styles.help} role={error ? 'alert' : undefined}>{note}</span> : null}
    </div>
  );
}
