import React, { useState } from 'react';
import { Info } from 'lucide-react';
import Sheet from '../common/Sheet';
import styles from './ConditionGrade.module.css';

/**
 * Condition grade chip. Tapping it opens a sheet that explains every grade. The labels and explanations come
 * from the API (GET /spec-schema meta.condition_grades); with no text from the API nothing is shown, so the
 * client never invents what a grade means.
 *
 * @param {object} props
 * @param {string|null|undefined} props.grade product.condition_grade (new, A, B, C)
 * @param {Array<{value: string, label: string, explain: string}>} props.grades
 */
export default function ConditionGrade({ grade, grades }) {
  const [open, setOpen] = useState(false);
  const current = grades.find((g) => g.value === grade);
  if (!grade || !current) return null;
  return (
    <>
      <button type="button" className={styles.chip} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span>{current.label}</span>
        <Info size={16} strokeWidth={1.75} aria-hidden="true" />
        <span className={styles.srOnly}>، اضغط لمعرفة المقصود بالدرجة</span>
      </button>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="درجة حالة الجهاز">
        <ul className={styles.list}>
          {grades.map((g) => (
            <li key={g.value} className={`${styles.item} ${g.value === grade ? styles.itemCurrent : ''}`}>
              <strong className={styles.label}>{g.label}</strong>
              <p className={styles.explain}>{g.explain}</p>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
