import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { ChevronDown, ChevronUp, Monitor, Smartphone } from 'lucide-react';
import PromoBanner from '../../../components/promo/PromoBanner';
import { PHONE_REFERENCE_WIDTH, trackWidth } from '../../../components/promo/bannerLayout';
import styles from './PromoPreview.module.css';

/** Phone preview = the track of a 375px phone inside the 16px page margin, so it matches the storefront card exactly. */
const DESIGN = { mobile: trackWidth(PHONE_REFERENCE_WIDTH), desktop: 1200 };

/** Renders children at the design width and scales them down to the container width (never up). */
function ScaledFrame({ designWidth, children }) {
  const wrap = useRef(null);
  const inner = useRef(null);
  const [box, setBox] = useState({ scale: 1, height: null });
  useEffect(() => {
    const w = wrap.current;
    const i = inner.current;
    if (!w || !i || typeof ResizeObserver === 'undefined') return undefined;
    const apply = () => {
      const scale = Math.min(1, w.clientWidth / designWidth) || 1;
      setBox({ scale, height: i.offsetHeight * scale });
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(w);
    ro.observe(i);
    return () => ro.disconnect();
  }, [designWidth]);
  return (
    <div ref={wrap} className={styles.scaleWrap} style={box.height ? { blockSize: box.height } : undefined}>
      <div ref={inner} className={styles.scaleInner} style={{ inlineSize: designWidth, transform: `scale(${box.scale})` }}>
        {children}
      </div>
    </div>
  );
}
ScaledFrame.propTypes = { designWidth: PropTypes.number.isRequired, children: PropTypes.node.isRequired };

/**
 * One live preview: a collapsible sticky mini preview with a phone / desktop toggle, scaled to the container width.
 * `promo` is the already-filled preview model (placeholders, see previewPromoFrom).
 */
export default function PromoPreview({ promo, placement }) {
  const [mode, setMode] = useState('mobile');
  const [open, setOpen] = useState(true);
  const strip = placement.endsWith('_strip');
  const variant = strip ? 'strip' : placement === 'cart_promo' ? 'compact' : 'banner';
  return (
    <section className={styles.preview} aria-label="معاينة العرض">
      <div className={styles.head}>
        <button type="button" className={styles.collapse} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span>معاينة مباشرة</span>
          {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
        </button>
        <div className={styles.toggle} role="radiogroup" aria-label="شكل المعاينة">
          <button type="button" role="radio" aria-checked={mode === 'mobile'} className={`${styles.mode} ${mode === 'mobile' ? styles.modeOn : ''}`} onClick={() => setMode('mobile')}>
            <Smartphone size={16} aria-hidden="true" /><span>جوال</span>
          </button>
          <button type="button" role="radio" aria-checked={mode === 'desktop'} className={`${styles.mode} ${mode === 'desktop' ? styles.modeOn : ''}`} onClick={() => setMode('desktop')}>
            <Monitor size={16} aria-hidden="true" /><span>سطح المكتب</span>
          </button>
        </div>
      </div>
      {open ? (
        <div className={styles.stage}>
          <ScaledFrame key={mode} designWidth={DESIGN[mode]}>
            <PromoBanner promo={promo} as="div" size={mode === 'desktop' ? 'lg' : 'sm'} variant={mode === 'desktop' && variant === 'compact' ? 'banner' : variant} />
          </ScaledFrame>
        </div>
      ) : null}
    </section>
  );
}
PromoPreview.propTypes = { promo: PropTypes.object.isRequired, placement: PropTypes.string.isRequired };
