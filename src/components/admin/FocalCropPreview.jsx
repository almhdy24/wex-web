import React from 'react';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Crosshair } from 'lucide-react';
import { nudgeFocal, focalToPosition } from '../../pages/admin/productForm/imageState';
import styles from './FocalCropPreview.module.css';

const STEP = 0.05;

/**
 * 4:3 card-crop preview with a focal-point marker. Tap/click the frame or nudge with the arrow buttons;
 * calls onChange({focal_x,focal_y,focalDirty}). Persisted on save via PATCH /admin/products/{id}/images/{imageId}.
 */
export default function FocalCropPreview({ item, onChange }) {
  if (!item) return null;
  const fx = item.focal_x ?? 0.5;
  const fy = item.focal_y ?? 0.5;
  const nudge = (dx, dy) => onChange(nudgeFocal(item, dx, dy));
  const onPick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    onChange({ focal_x: Math.round(((e.clientX - r.left) / r.width) * 100) / 100, focal_y: Math.round(((e.clientY - r.top) / r.height) * 100) / 100, focalDirty: true });
  };
  return (
    <div className={styles.wrap}>
      <p className={styles.title}>معاينة قص 4:3 ونقطة التركيز</p>
      <div className={styles.frame} onClick={onPick} role="presentation">
        <img src={item.url} alt="" className={styles.img} style={{ objectPosition: focalToPosition(fx, fy) }} />
        <span className={styles.dot} style={{ left: `${fx * 100}%`, top: `${fy * 100}%` }}><Crosshair size={20} aria-hidden="true" /></span>
      </div>
      <div className={styles.pad} role="group" aria-label="تحريك نقطة التركيز">
        <button type="button" className={styles.btn} aria-label="أعلى" onClick={() => nudge(0, -STEP)}><ChevronUp size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.btn} aria-label="يمين" onClick={() => nudge(STEP, 0)}><ChevronRight size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.btn} aria-label="يسار" onClick={() => nudge(-STEP, 0)}><ChevronLeft size={18} aria-hidden="true" /></button>
        <button type="button" className={styles.btn} aria-label="أسفل" onClick={() => nudge(0, STEP)}><ChevronDown size={18} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
