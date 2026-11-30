import React, { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import MediaPicker from './MediaPicker';
import CropPreview from './CropPreview';
import styles from './media.module.css';

/**
 * Form field for one library image. Admins never type a path or URL.
 * value: asset-like {id, url, ...} or null. onChange(asset | null).
 */
export default function MediaField({ label, value, onChange, usage = 'hero', optional = true, error, hint }) {
  const [open, setOpen] = useState(false);
  const labelId = `mf-${usage}-label`;
  return (
    <div className={styles.fieldImg} role="group" aria-labelledby={labelId}>
      <span id={labelId} className={styles.fieldLabel}>{label}{optional ? ' (اختياري)' : ''}</span>
      {value ? <CropPreview asset={value} usage={usage} className={styles.cropSingle} /> : <p className={styles.hint}>{hint || 'لم تُختر صورة.'}</p>}
      <div className={styles.row}>
        <button type="button" className={styles.btn} onClick={() => setOpen(true)}>
          <ImagePlus size={18} aria-hidden="true" />
          <span>{value ? 'تغيير الصورة' : 'اختيار صورة من المكتبة'}</span>
        </button>
        {value ? (
          <button type="button" className={styles.btn} onClick={() => onChange(null)}>
            <X size={18} aria-hidden="true" />
            <span>إزالة الصورة</span>
          </button>
        ) : null}
      </div>
      {error ? <p className={styles.alert} role="alert">{error}</p> : null}
      <MediaPicker
        isOpen={open} onClose={() => setOpen(false)} usage={usage} selection="single" initial={value?.id ? [value] : []}
        onConfirm={(assets) => { setOpen(false); onChange(assets[0] || null); }}
      />
    </div>
  );
}
