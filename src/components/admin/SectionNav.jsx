import React from 'react';
import { Check, AlertCircle } from 'lucide-react';
import styles from './SectionNav.module.css';

/**
 * Sticky section navigation with a progress bar: horizontal scrolling chips on phones,
 * a vertical rail on desktop. sections: [{id,label,state:'idle'|'done'|'error'}].
 */
export default function SectionNav({ sections = [], activeId, onSelect, progress = 0, className = '' }) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <nav className={`${styles.nav} ${className}`} aria-label="أقسام النموذج">
      <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="اكتمال النموذج">
        <span className={styles.bar} style={{ inlineSize: `${pct}%` }} />
        <span className={styles.pct}>{pct}%</span>
      </div>
      <ol className={styles.list}>
        {sections.map((s, i) => (
          <li key={s.id} className={styles.item}>
            <a
              href={`#sec-${s.id}`}
              className={`${styles.link} ${activeId === s.id ? styles.active : ''} ${s.state === 'error' ? styles.error : ''}`}
              aria-current={activeId === s.id ? 'step' : undefined}
              onClick={(e) => { e.preventDefault(); onSelect?.(s.id); }}
            >
              <span className={styles.num} aria-hidden="true">
                {s.state === 'done' ? <Check size={14} /> : s.state === 'error' ? <AlertCircle size={14} /> : i + 1}
              </span>
              <span className={styles.label}>{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
