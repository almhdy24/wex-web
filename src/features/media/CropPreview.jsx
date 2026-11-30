import React from 'react';
import { cropWarning, previewUrl, usageSpec } from './mediaLogic';
import styles from './media.module.css';

/** Shows how an asset will be cropped for a usage (4:3 card, 16:9 hero, 1:1 brand). */
export default function CropPreview({ asset, usage = 'product', className = '', showNote = true }) {
  const spec = usageSpec(usage);
  if (!asset) return null;
  return (
    <div className={className}>
      <div className={styles.crop} style={{ aspectRatio: `${spec.ratio}` }}>
        <img className={styles.cropImg} src={previewUrl(asset)} alt={asset.alt_ar || ''} loading="lazy" decoding="async" />
      </div>
      {showNote ? (
        <p className={styles.hint}>
          {`تظهر الصورة بنسبة ${spec.label} (${spec.name}).`}
          {cropWarning(asset, spec.ratio) ? ' سيُقص جزء كبير من الصورة. اختر صورة أقرب لهذه النسبة.' : ''}
        </p>
      ) : null}
    </div>
  );
}
