import React from 'react';
import styles from './Tag.module.css';

/**
 * Tag: a small static label (condition, "new", grade). Not interactive; use Chip for filters.
 *
 * @param {object} props
 * @param {'neutral'|'primary'|'success'|'warning'|'danger'} [props.tone]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export default function Tag({ tone = 'neutral', children, className = '', ...rest }) {
  return (
    <span className={`${styles.tag} ${styles[tone] || styles.neutral} ${className}`.trim()} {...rest}>
      {children}
    </span>
  );
}
