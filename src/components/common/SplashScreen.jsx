import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ar } from '../../content/ar';
import styles from './SplashScreen.module.css';

/**
 * WEX Brand Loading Screen & First-Impression Experience
 *
 * Designed to represent WEX Technology with world-class e-commerce elegance.
 * - Zero artificial minimum delay: exits immediately once critical initialization completes (isReady=true)
 * - Safety ceiling timeout: ensures a slow start or an API hang never traps the customer
 * - Pre-hydration and layout-shift prevention: aligns with root canvas
 * - Full Arabic RTL support and refined bilingual typography
 * - Accessible: supports reduced motion, semantic status role, keyboard Escape/Enter and tap to skip
 * - Shows only brand facts: the real X mark, the name and what the shop sells (no location:
 *   the address is an admin setting and is shown where it matters, e.g. checkout)
 */
export default function SplashScreen({
  isReady = false,
  onFinish,
  maxWaitMs = 2200,
  showSlowNoticeAfterMs = 750,
}) {
  const [isExiting, setIsExiting] = useState(false);
  const [showSlowNotice, setShowSlowNotice] = useState(false);
  const exitCalledRef = useRef(false);

  const handleClose = useCallback(() => {
    if (exitCalledRef.current) return;
    exitCalledRef.current = true;
    setIsExiting(true);

    const isReduced =
      typeof document !== 'undefined' &&
      (document.documentElement.getAttribute('data-motion') === 'reduced' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const exitDuration = isReduced ? 0 : 240;

    setTimeout(() => {
      try {
        sessionStorage.setItem('wex_splash_shown', 'true');
      } catch {
        // ignore storage errors
      }
      if (onFinish) onFinish();
    }, exitDuration);
  }, [onFinish]);

  // Reactive dismissal: when data readiness is signaled, exit without delay
  useEffect(() => {
    if (isReady) {
      handleClose();
    }
  }, [isReady, handleClose]);

  // Safety ceiling: never lock the user out if the start is slow
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      handleClose();
    }, maxWaitMs);

    return () => clearTimeout(safetyTimer);
  }, [maxWaitMs, handleClose]);

  // Neutral progress note after a delay. It says nothing about the network: the one network message is src/net/NetLine.
  useEffect(() => {
    const noticeTimer = setTimeout(() => {
      setShowSlowNotice(true);
    }, showSlowNoticeAfterMs);

    return () => clearTimeout(noticeTimer);
  }, [showSlowNoticeAfterMs]);

  // Keyboard accessibility: Escape or Enter allows immediate proceed
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  return (
    <aside
      className={`${styles.splashContainer} ${isExiting ? styles.exit : ''}`}
      role="status"
      aria-live="polite"
      aria-label={ar.splash.ariaLabel || ar.splash.title}
      onClick={handleClose}
    >
      <div className={styles.contentWrapper}>
        {/* The real WEX "X" mark as a sub-1 KB vector: instant on slow mobile data. */}
        <svg
          className={styles.brandMark}
          viewBox="0 0 64 64"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          data-testid="wex-x-mark"
        >
          <rect className={styles.markNavy} width="64" height="64" rx="18" fill="var(--wex-primary)" />
          <polyline className={styles.markBlue} points="13,19 23,45 32,27 41,45 51,19" fill="none" stroke="var(--wex-white)" strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="51" cy="19" r="5.4" fill="#F0A530" />
        </svg>

        <h1 className={styles.brandTitle}>{ar.splash.title}</h1>
        <span className={styles.brandEn}>{ar.splash.brandEn || 'WEX TECHNOLOGY'}</span>
        <p className={styles.brandSubtitle}>{ar.splash.subtitle}</p>

        <div className={styles.progressArea}>
          <div className={styles.hairlineTrack} role="progressbar" aria-label={ar.common.loading}>
            <div className={styles.hairlineThumb} />
          </div>
          <p className={styles.slowNotice} aria-hidden={!showSlowNotice}>
            {showSlowNotice ? ar.splash.initializing : '\u00a0'}
          </p>
        </div>
      </div>
    </aside>
  );
}
