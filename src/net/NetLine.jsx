import React from 'react';
import { t } from '../utils/strings';
import { relativeTimeAr } from '../utils/relativeTimeAr';
import { isProblem } from './monitor.js';
import { useNetContext, useNetState } from './NetProvider.jsx';
import styles from './NetLine.module.css';

const TEXT = {
  slow_network: 'net.slow_network',
  slow_server: 'net.slow_server',
  no_internet: 'net.no_internet',
  device_offline: 'net.device_offline',
  server_down: 'net.server_down',
  back_online: 'net.back_online',
};

/** "آخر تحديث قبل {age}": relativeTimeAr already carries the leading "قبل". */
export function ageText(at, now = Date.now()) {
  const rel = relativeTimeAr(new Date(at), new Date(now));
  const age = !rel || rel === 'الآن' ? 'لحظات' : rel.replace(/^قبل\s+/, '');
  return t('net.age', { age });
}

/**
 * The only network message in the product: one quiet neutral line (role=status, polite) under the header.
 * @param {{layout?: 'store'|'admin', onViewSaved?: () => void}} props
 */
export default function NetLine({ layout = 'store', onViewSaved }) {
  const { monitor, whatsapp } = useNetContext();
  const { kind, snapshotAt, dismissed } = useNetState();
  // The live region stays mounted so screen readers announce the text when it appears.
  const admin = layout === 'admin';
  // the admin gets admin wording and no storefront actions (WhatsApp order, saved catalog)
  const text = kind ? t(admin && kind === 'server_down' ? 'net.admin_server_down' : TEXT[kind]) : '';
  const problem = isProblem(kind);
  const showAge = snapshotAt !== null && (kind === 'no_internet' || kind === 'device_offline' || kind === 'server_down');
  const wa = whatsapp && !admin ? `https://wa.me/${String(whatsapp).replace(/\D/g, '')}` : '';

  return (
    <div
      className={`${styles.line} ${layout === 'admin' ? styles.admin : styles.store}`}
      role="status"
      aria-live="polite"
      hidden={!kind || Boolean(dismissed)}
      data-net-kind={kind || ''}
    >
      {kind && <span className={styles.text}>{text}</span>}
      {showAge && <span className={styles.chip}>{ageText(snapshotAt)}</span>}
      {problem && (
        <span className={styles.actions}>
          <button type="button" className={styles.action} onClick={() => monitor?.retryNow()}>{t('net.retry')}</button>
          {kind === 'server_down' && wa && (
            <a className={styles.action} href={wa} target="_blank" rel="noopener noreferrer">{t('net.whatsapp')}</a>
          )}
          {kind === 'server_down' && snapshotAt !== null && onViewSaved && (
            <button type="button" className={styles.action} onClick={onViewSaved}>{t('net.viewSaved')}</button>
          )}
        </span>
      )}
    </div>
  );
}
