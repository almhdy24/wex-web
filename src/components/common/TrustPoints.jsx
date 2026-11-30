import { ShieldCheck } from 'lucide-react';
import { useAppConfig } from '../../hooks/useAppConfig';
import styles from './TrustPoints.module.css';

export const TRUST_MAX = 3;
export const TRUST_TITLE_MAX = 18;
export const TRUST_SUB_MAX = 30;

/** Valid trust points from /app-config: at most 3, title up to 18 and sub up to 30 characters. */
export function pickTrustPoints(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && typeof p.title === 'string' && p.title.trim() !== '' && p.title.length <= TRUST_TITLE_MAX
      && (p.sub === undefined || p.sub === null || (typeof p.sub === 'string' && p.sub.length <= TRUST_SUB_MAX)))
    .slice(0, TRUST_MAX);
}

/**
 * The trust strip. Its points come ONLY from /app-config trust_points (set by the shop in the admin);
 * with none it renders nothing. No built-in slogans.
 */
export default function TrustPoints({ points, className = '' }) {
  const { config } = useAppConfig();
  const list = pickTrustPoints(points !== undefined ? points : config.trust_points);
  if (list.length === 0) return null;
  return (
    <ul className={`${styles.strip} ${className}`} aria-label="نقاط الثقة">
      {list.map((p) => (
        <li key={p.title} className={styles.point}>
          <ShieldCheck size={16} className={styles.icon} aria-hidden="true" />
          <span className={styles.title}>{p.title}</span>
          {p.sub ? <span className={styles.sub}>{p.sub}</span> : null}
        </li>
      ))}
    </ul>
  );
}
