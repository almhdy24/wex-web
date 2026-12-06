/* global __WEX_BUILD_ID__, __WEX_BUILD_DATE__ */
import React from 'react';
import { useCapabilities, missingFeatures, mismatchLine } from './capabilities';
import styles from './BuildInfo.module.css';

const BUILD = typeof __WEX_BUILD_ID__ !== 'undefined' ? __WEX_BUILD_ID__ : 'dev';
const DATE = typeof __WEX_BUILD_DATE__ !== 'undefined' ? __WEX_BUILD_DATE__ : '';
const day = (iso) => (iso ? String(iso).slice(0, 10) : '');

/** Admin "More" sheet footer: admin build (commit, date), API build, and one line when the API lacks a needed feature. */
export default function BuildInfo() {
  const caps = useCapabilities();
  const line = mismatchLine(missingFeatures(caps));
  return (
    <div className={styles.info} data-testid="build-info">
      {line ? <p className={styles.warn} role="status" data-testid="caps-line">{line}</p> : null}
      <p className={styles.meta}>
        لوحة الإدارة: <bdi dir="ltr">{BUILD}</bdi>{DATE ? <> · <bdi dir="ltr">{day(DATE)}</bdi></> : null}
      </p>
      <p className={styles.meta}>
        الـ API:{' '}
        {caps?.known
          ? (caps.old ? 'إصدار أقدم من فحص التوافق' : <bdi dir="ltr">{caps.commit || 'بلا ختم'}{caps.builtAt ? ` · ${day(caps.builtAt)}` : ''}</bdi>)
          : 'لم يُعرف بعد'}
      </p>
    </div>
  );
}
