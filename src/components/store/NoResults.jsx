import React from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import Button from '../common/Button';
import { useAppConfig } from '../../hooks/useAppConfig';
import { buildWhatsAppLink } from '../../utils/shopSettings';
import styles from './NoResults.module.css';

export const CATEGORY_LINKS = [
  { id: 'laptops', label: 'لابتوبات' },
  { id: 'phones', label: 'هواتف' },
  { id: 'accessories', label: 'ملحقات' },
];

/**
 * Empty catalog result: what happened, what to do next (clear filters, other categories, ask the shop).
 * The WhatsApp number comes from /app-config; without one the contact line is not shown.
 *
 * @param {object} props
 * @param {string} [props.query] the searched text
 * @param {boolean} props.filtered any filter active
 * @param {() => void} props.onClear
 */
export default function NoResults({ query = '', filtered, onClear }) {
  const { config } = useAppConfig();
  const wa = buildWhatsAppLink(
    config.whatsapp_number,
    query ? `السلام عليكم، أبحث عن: ${query}` : 'السلام عليكم، أبحث عن جهاز ولم أجده في المتجر.',
  );
  return (
    <div className={styles.wrap}>
      <EmptyState
        title="لا توجد أجهزة مطابقة. جرّب تغيير التصفية."
        description={query ? `لم نجد نتائج لـ «${query}». تحقق من الكتابة أو جرّب كلمة أقصر.` : 'جرّب إزالة بعض عوامل التصفية أو تصفّح قسمًا آخر.'}
        action={filtered ? <Button variant="secondary" onClick={onClear}>مسح التصفية</Button> : null}
      />
      <nav className={styles.cats} aria-label="الأقسام">
        {CATEGORY_LINKS.map((c) => (
          <Link key={c.id} className={styles.cat} to={`/products?category=${c.id}`}>{c.label}</Link>
        ))}
      </nav>
      {wa ? (
        <div className={styles.ask}>
          <p className={styles.askText}>لم تجد ما تبحث عنه؟ راسلنا على واتساب ونساعدك في إيجاد الجهاز المناسب.</p>
          <a className={styles.waLink} href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>راسلنا على واتساب</span>
          </a>
        </div>
      ) : null}
    </div>
  );
}
