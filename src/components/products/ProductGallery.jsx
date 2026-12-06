import React, { useMemo, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import ProductTypeSvg from '../common/ProductTypeSvg';
import Lightbox from '../common/Lightbox';
import { imageSources } from '../../utils/imageVariants';
import styles from './ProductGallery.module.css';

/**
 * Product photos: swipeable stage (4:3 box, so nothing shifts while the image loads), thumbnails, zoom.
 * Each image uses its API variants (w480/w960/w1600) as srcset; rows without variants fall back to `path`.
 *
 * @param {object} props
 * @param {Array<object>} props.images API images (path, thumb_path, variants, focal)
 * @param {string} props.name product name, used for alt text
 * @param {string} [props.type] product type for the placeholder
 * @param {React.ReactNode} [props.badge] overlay (condition tag)
 * @param {React.ReactNode} [props.actions] overlay controls (favorite)
 */
export default function ProductGallery({ images, name, type = 'laptop', badge = null, actions = null }) {
  const slides = useMemo(
    () => (images || []).map((img, i) => ({ ...imageSources(img), focal: img.focal || null, alt: `${name} - صورة ${i + 1}` })).filter((s) => s.src),
    [images, name],
  );
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [broken, setBroken] = useState(false);
  const scroller = useRef(null);

  const go = (i) => {
    setIndex(i);
    const el = scroller.current;
    if (el && el.children[i]?.scrollIntoView) el.children[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    const i = Math.round(Math.abs(el.scrollLeft) / (el.clientWidth || 1));
    if (i >= 0 && i < slides.length && i !== index) setIndex(i);
  };

  const hasPhotos = slides.length > 0 && !broken;

  return (
    <div className={styles.gallery}>
      <div className={`${styles.stage} ${hasPhotos ? '' : styles.stageEmpty}`}>
        {badge ? <div className={styles.badge}>{badge}</div> : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
        {hasPhotos ? (
          <>
            <div ref={scroller} className={styles.scroll} onScroll={onScroll}>
              {slides.map((s, i) => (
                <button key={`${i}-${s.src}`} type="button" className={styles.slide} onClick={() => setZoom(true)} aria-label={`تكبير الصورة ${i + 1} من ${slides.length}`}>
                  <img
                    src={s.src}
                    srcSet={s.srcSet}
                    sizes="(min-width: 1024px) 560px, 100vw"
                    alt={s.alt}
                    className={styles.image}
                    style={s.focal ? { objectPosition: `${Math.round(s.focal.x * 100)}% ${Math.round(s.focal.y * 100)}%` } : undefined}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    fetchPriority={i === 0 ? 'high' : 'auto'}
                    decoding="async"
                    width="640"
                    height="480"
                    onError={() => setBroken(true)}
                  />
                </button>
              ))}
            </div>
            <span className={styles.zoomHint} aria-hidden="true"><Maximize2 size={16} strokeWidth={1.75} /></span>
            {slides.length > 1 ? (
              <span className={styles.dots} aria-hidden="true">
                {slides.map((s, i) => <span key={i} className={`${styles.dot} ${i === index ? styles.dotActive : ''}`} />)}
              </span>
            ) : null}
          </>
        ) : (
          <div className={styles.placeholder}><ProductTypeSvg type={type} /><span className={styles.placeholderText}>لا توجد صورة لهذا الجهاز بعد</span></div>
        )}
      </div>

      {hasPhotos && slides.length > 1 ? (
        <div className={styles.thumbs} role="group" aria-label="صور الجهاز">
          {slides.map((s, i) => (
            <button key={`${i}-${s.src}`} type="button" className={`${styles.thumb} ${i === index ? styles.thumbActive : ''}`} onClick={() => go(i)}
              aria-label={`عرض الصورة ${i + 1}`} aria-current={i === index}>
              <img src={s.thumb} alt="" width="64" height="48" loading="lazy" decoding="async" className={styles.thumbImg} />
            </button>
          ))}
        </div>
      ) : null}

      <Lightbox isOpen={zoom && hasPhotos} images={slides.map((s) => ({ url: s.full, alt: s.alt }))} initialIndex={index} onClose={() => setZoom(false)} />
    </div>
  );
}
