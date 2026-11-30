import React from 'react';
import { formatDate, format12hTime } from '../../utils/formatters';
import styles from './DateText.module.css';

/**
 * DateText: a date (and optional time) in Khartoum time with Latin digits, bidi safe.
 * For an order "created" line with a relative suffix use OrderDate.
 *
 * @param {object} props
 * @param {string|Date|null|undefined} props.value ISO string or Date
 * @param {boolean} [props.withTime]
 * @param {string} [props.className]
 */
export default function DateText({ value, withTime = false, className = '' }) {
  if (!value) return null;
  const iso = value instanceof Date ? value.toISOString() : value;
  const date = formatDate(iso);
  if (!date) return null;
  return (
    <span className={`${styles.date} ${className}`.trim()}>
      <time dateTime={iso}>
        <bdi dir="ltr">{date}</bdi>
        {withTime ? <> <bdi dir="rtl">{format12hTime(iso)}</bdi></> : null}
      </time>
    </span>
  );
}
