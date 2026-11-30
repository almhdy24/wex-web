import { Link } from 'react-router-dom';
import { Info, AlertTriangle, AlertCircle, CheckCircle2, X, ArrowLeft, ExternalLink } from 'lucide-react';
import styles from './AppBanner.module.css';

const ICONS = { info: Info, warning: AlertTriangle, critical: AlertCircle, success: CheckCircle2 };

const isExternal = (url) => /^https?:\/\//i.test(url || '');
const hasText = (v) => (typeof v === 'string' ? v.trim() !== '' : v !== null && v !== undefined && v !== false);

/**
 * The one banner of the storefront (orders paused, announcements, ...). It renders ONLY when it has content:
 * no title and no body means nothing at all (never an empty coloured bar).
 *
 * @param {object} props
 * @param {'info'|'warning'|'critical'|'success'} [props.kind]
 * @param {string} [props.title]
 * @param {import('react').ReactNode} [props.children] body text
 * @param {{url: string, label: string}} [props.link]
 * @param {() => void} [props.onDismiss] shows a close button when given
 * @param {string} [props.dismissLabel]
 * @param {'status'|'alert'} [props.role]
 * @param {string} [props.className]
 */
export default function AppBanner({ kind = 'info', title, children, link, onDismiss, dismissLabel = 'إغلاق', role = 'status', leaving = false, className = '' }) {
  if (!hasText(title) && !hasText(children)) return null;
  const Icon = ICONS[kind] || Info;
  const external = link && isExternal(link.url);
  const LinkIcon = external ? ExternalLink : ArrowLeft;
  return (
    <aside className={`${styles.banner} ${styles[kind] || styles.info} ${leaving ? styles.leaving : ''} ${className}`} role={role}>
      <span className={styles.icon} aria-hidden="true"><Icon size={18} /></span>
      <div className={styles.text}>
        {hasText(title) ? <strong className={styles.title}>{title}</strong> : null}
        {hasText(children) ? <span className={styles.body}>{children}</span> : null}
        {link && hasText(link.url) ? (
          external ? (
            <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.link}>
              <span>{link.label}</span><LinkIcon size={14} aria-hidden="true" />
            </a>
          ) : (
            <Link to={link.url} className={styles.link}>
              <span>{link.label}</span><LinkIcon size={14} aria-hidden="true" />
            </Link>
          )
        ) : null}
      </div>
      {onDismiss ? (
        <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label={dismissLabel} title={dismissLabel}>
          <X size={16} aria-hidden="true" />
        </button>
      ) : null}
    </aside>
  );
}
