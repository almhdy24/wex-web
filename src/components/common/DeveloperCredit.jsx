import React from 'react';
import { STRINGS } from '../../strings.g';
import styles from './DeveloperCredit.module.css';

const DEV_SITE = 'https://almhdy24.com/';
const DEV_REQUEST = 'https://almhdy24.com/request/';

/** Developer credit shown at the foot of the About page: logo, name, one honest line, one action. */
export default function DeveloperCredit() {
  return (
    <aside className={styles.credit} aria-label={STRINGS['about.dev.label']}>
      <a className={styles.identity} href={DEV_SITE} target="_blank" rel="noopener noreferrer">
        <img className={styles.logo} src="/brand/elmahdi-dev.svg" alt={STRINGS['about.dev.logoAlt']} width="44" height="44" loading="lazy" decoding="async" />
        <span className={styles.who}>
          <span className={styles.label}>{STRINGS['about.dev.label']}</span>
          <span className={styles.name}>{STRINGS['about.dev.name']}</span>
          <span className={styles.brand} dir="ltr">{STRINGS['about.dev.brand']}</span>
        </span>
      </a>
      <p className={styles.tagline}>{STRINGS['about.dev.tagline']}</p>
      <a className={styles.cta} href={DEV_REQUEST} target="_blank" rel="noopener noreferrer">{STRINGS['about.dev.cta']}</a>
    </aside>
  );
}
