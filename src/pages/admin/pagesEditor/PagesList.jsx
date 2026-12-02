import React from 'react';
import { Eye, FileText, Pencil, Plus } from 'lucide-react';
import Button from '../../../components/common/Button';
import DateText from '../../../components/common/DateText';
import StatusChip from '../../../components/admin/StatusChip';
import { listWithMissing, isProtectedSlug } from './pagesLogic';
import styles from './PagesList.module.css';

/** Cards of every stored page (status, protected badge, last update, effective date) plus the standard pages not created yet. */
export default function PagesList({ pages, onEdit, onCreate, canEdit = true }) {
  return (
    <ul className={styles.list}>
      {listWithMissing(pages).map((p) => (
        <li key={p.slug} className={styles.card} data-slug={p.slug}>
          <div className={styles.top}>
            <FileText size={20} className={styles.icon} aria-hidden="true" />
            <div className={styles.titleBox}>
              <h3 className={styles.title}>{p.title}</h3>
              <span className={styles.slug} dir="ltr"><bdi>/{p.slug}</bdi></span>
            </div>
            <div className={styles.chips}>
              {p.missing
                ? <StatusChip status="missing" label="غير منشأة" variant="warning" />
                : <StatusChip status={p.is_active ? 'active' : 'inactive'} label={p.is_active ? 'فعّالة' : 'معطّلة'} variant={p.is_active ? 'success' : 'neutral'} />}
              {isProtectedSlug(p.slug) && <span className={styles.protectedBadge}>محمية</span>}
            </div>
          </div>
          {!p.missing && (
            <p className={styles.dates}>
              <span>آخر تحديث: {p.updated_at ? <DateText value={p.updated_at} withTime /> : '—'}</span>
              <span>تاريخ السريان: {p.effective_date ? <DateText value={`${String(p.effective_date).slice(0, 10)}T12:00:00Z`} /> : '—'}</span>
            </p>
          )}
          <div className={styles.actions}>
            {p.missing ? (
              canEdit ? <Button variant="secondary" icon={Plus} onClick={() => onCreate(p.slug)}>إنشاء الصفحة</Button> : null
            ) : (
              <Button variant="secondary" icon={canEdit ? Pencil : Eye} onClick={() => onEdit(p)}>{canEdit ? 'تعديل' : 'عرض'} {p.title}</Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
