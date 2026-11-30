import React from 'react';
import SpecValue from '../../utils/formatSpecValue';
import { Tag } from '../common';
import styles from './ProductSpecs.module.css';

/**
 * Key specs grid (first rows in schema order) and the full spec table grouped by schema group.
 * Multiselect values are shown as chips.
 *
 * @param {object} props
 * @param {Array<{group: string, title: string, rows: Array<{label: string, value: string, chips: string[]|null}>}>} props.groups
 * @param {Array<{label: string, value: string}>} props.keyRows
 */
export default function ProductSpecs({ groups, keyRows }) {
  if (groups.length === 0) {
    return <p className={styles.empty}>لم تُضف مواصفات لهذا المنتج بعد. للاستفسار عن التفاصيل اتصل بالمحل.</p>;
  }
  return (
    <div className={styles.wrap}>
      {keyRows.length > 0 ? (
        <dl className={styles.keyGrid} aria-label="أهم المواصفات">
          {keyRows.map((r) => (
            <div key={r.label} className={styles.keyCell}>
              <dt className={styles.keyLabel}>{r.label}</dt>
              <dd className={styles.keyValue}><SpecValue value={r.chips ? r.chips.join('، ') : r.value} /></dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className={styles.table}>
        {groups.map((g) => (
          <section key={g.group} className={styles.group} aria-label={g.title}>
            <h3 className={styles.groupTitle}>{g.title}</h3>
            <dl className={styles.rows}>
              {g.rows.map((r) => (
                <div key={r.label} className={styles.row}>
                  <dt className={styles.label}>{r.label}</dt>
                  <dd className={styles.value}>
                    {r.chips ? (
                      <span className={styles.chips}>{r.chips.map((c) => <Tag key={c} tone="neutral">{c}</Tag>)}</span>
                    ) : (
                      <SpecValue value={r.value} />
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
