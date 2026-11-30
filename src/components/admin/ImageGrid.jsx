import React, { useState } from 'react';
import { Star, Trash2, Undo2, ArrowUp, ArrowDown, RotateCw, AlertCircle, Loader2, Crosshair } from 'lucide-react';
import { focalToPosition } from '../../pages/admin/productForm/imageState';
import styles from './ImageGrid.module.css';

/**
 * Sortable image grid (HTML5 drag + up/down buttons for touch/keyboard). Items are soft-deleted with Undo.
 * Handlers: onMove(from,to) onCover(key) onDelete(key) onUndo(key) onRetry(key) onSelect(key).
 */
export default function ImageGrid({ items = [], selectedKey, onMove, onCover, onDelete, onUndo, onRetry, onSelect }) {
  const [drag, setDrag] = useState(null);
  const live = items.filter((i) => !i.deleted);
  return (
    <ul className={styles.grid} aria-label="صور المنتج">
      {items.map((it, idx) => {
        const liveIdx = live.findIndex((x) => x.key === it.key);
        const cover = liveIdx === 0;
        const nm = `الصورة ${(liveIdx === -1 ? idx : liveIdx) + 1} من ${live.length}`;
        return (
          <li
            key={it.key}
            className={`${styles.cell} ${it.deleted ? styles.deleted : ''} ${selectedKey === it.key ? styles.selected : ''}`}
            draggable={!it.deleted}
            onDragStart={() => setDrag(idx)}
            onDragOver={(e) => drag !== null && e.preventDefault()}
            onDrop={() => { if (drag !== null) onMove?.(drag, idx); setDrag(null); }}
            onDragEnd={() => setDrag(null)}
          >
            <button type="button" className={styles.thumbBtn} onClick={() => !it.deleted && onSelect?.(it.key)} aria-label={`${nm}: اختيار لضبط التركيز`}>
              <img src={it.url} alt="" className={styles.thumb} style={{ objectPosition: focalToPosition(it.focal_x, it.focal_y) }} />
            </button>
            {cover && !it.deleted ? <span className={styles.badge}><Star size={12} aria-hidden="true" /> الغلاف</span> : null}
            {it.status === 'uploading' ? <div className={styles.overlay} role="status"><Loader2 size={20} className={styles.spin} aria-hidden="true" /><span>جارٍ الرفع</span></div> : null}
            {it.status === 'error' ? (
              <div className={`${styles.overlay} ${styles.err}`} role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span className={styles.errText}>{it.error || 'تعذر الرفع'}</span>
                <button type="button" className={styles.mini} onClick={() => onRetry?.(it.key)}><RotateCw size={14} aria-hidden="true" /> أعد المحاولة</button>
              </div>
            ) : null}
            {it.status === 'queued' && !it.deleted ? <span className={styles.queued}>يُرفع عند الحفظ</span> : null}
            {it.deleted ? (
              <div className={styles.overlay}>
                <span>سيُحذف عند الحفظ</span>
                <button type="button" className={styles.mini} onClick={() => onUndo?.(it.key)}><Undo2 size={14} aria-hidden="true" /> تراجع</button>
              </div>
            ) : (
              <div className={styles.tools}>
                <button type="button" className={styles.tool} aria-label={`${nm}: تقديم`} disabled={liveIdx <= 0} onClick={() => onMove?.(idx, items.indexOf(live[liveIdx - 1]))}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className={styles.tool} aria-label={`${nm}: تأخير`} disabled={liveIdx >= live.length - 1} onClick={() => onMove?.(idx, items.indexOf(live[liveIdx + 1]))}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" className={styles.tool} aria-label={`${nm}: تعيين كغلاف`} disabled={cover} onClick={() => onCover?.(it.key)}><Star size={16} aria-hidden="true" /></button>
                <button type="button" className={styles.tool} aria-label={`${nm}: ضبط نقطة التركيز`} onClick={() => onSelect?.(it.key)}><Crosshair size={16} aria-hidden="true" /></button>
                <button type="button" className={`${styles.tool} ${styles.danger}`} aria-label={`${nm}: حذف`} onClick={() => onDelete?.(it.key)}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
