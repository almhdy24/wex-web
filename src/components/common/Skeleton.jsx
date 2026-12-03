import React, { useEffect, useId } from 'react';
import { getNetMonitor } from '../../net/evidence.js';
import styles from './Skeleton.module.css';

/** A skeleton on screen = a section still loading: the network monitor times it (slow only after 12 s). */
function useSectionLoading() {
  const id = useId();
  useEffect(() => {
    const monitor = getNetMonitor();
    monitor?.sectionStart(id);
    return () => getNetMonitor()?.sectionEnd(id);
  }, [id]);
}

export function Skeleton({
  variant = 'text',
  width,
  height,
  borderRadius,
  className = '',
}) {
  useSectionLoading();
  const variantClass = styles[variant] || styles.text;

  const dynamicStyle = (width || height || borderRadius) ? {
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
    ...(borderRadius ? { borderRadius } : {}),
  } : undefined;

  return (
    <div
      className={`${styles.skeleton} ${variantClass} ${className}`}
      style={dynamicStyle}
      aria-hidden="true"
    />
  );
}

export function ProductCardSkeleton() {
  useSectionLoading();
  return (
    // Same anatomy as ProductCard (4:3 photo, 2-line title, one line, price + 44px circle)
    // so nothing shifts when products arrive.
    <div className={styles.productCard} aria-hidden="true">
      <div className={styles.productImage} />
      <div className={styles.productInfo}>
        <div className={styles.productBar1} />
        <div className={styles.productBar1b} />
        <div className={styles.productBar2} />
      </div>
      <div className={styles.productFooter}>
        <div className={styles.productPrice} />
        <div className={styles.productButton} />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }) {
  useSectionLoading();
  return (
    <div className={styles.tableSkeleton} aria-hidden="true">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className={styles.tableRow}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} variant="text" />
          ))}
        </div>
      ))}
    </div>
  );
}

export default Skeleton;
