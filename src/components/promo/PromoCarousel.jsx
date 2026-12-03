import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import PromoBanner from './PromoBanner';
import { promotionsApi, promoHref } from '../../api/promotions';
import { isDataSaver } from '../../utils/dataSaver';
import { AUTOPLAY_MS, GAP, autoplayAllowed, indexFromScroll, nextIndex } from './bannerLayout';
import styles from './PromoCarousel.module.css';

function useLarge() {
  const [large, setLarge] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 768px)');
    if (!mq) return undefined;
    const on = (e) => setLarge(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return large;
}

export function usePromotions(placement) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let ok = true;
    const load = () => promotionsApi.list(placement).then((r) => ok && setItems(r));
    load();
    const off = promotionsApi.subscribe?.(load);
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { ok = false; off?.(); document.removeEventListener('visibilitychange', onVisible); };
  }, [placement]);
  return items;
}

/**
 * CSS scroll-snap carousel. Layout numbers are in bannerLayout.js: the active card starts at the page margin,
 * the next one peeks 24px from the end edge, 8px between cards. 6s autoplay pauses on touch/hover/hidden tab and
 * is off for reduced motion and data saver; it loops only with 3+ banners.
 */
export function PromoCarousel({ placement, whatsapp }) {
  const items = usePromotions(placement);
  const large = useLarge();
  const track = useRef(null);
  const paused = useRef(false);
  const [index, setIndex] = useState(0);
  const count = items ? items.length : 0;

  const slideSize = useCallback(() => {
    const slide = track.current?.firstElementChild;
    return slide ? slide.getBoundingClientRect().width : 0;
  }, []);

  const onScroll = useCallback(() => {
    const el = track.current;
    const w = slideSize();
    if (!el || !w) return;
    setIndex(indexFromScroll(el.scrollLeft, w, el.children.length));
  }, [slideSize]);

  useEffect(() => {
    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (!autoplayAllowed({ count, reducedMotion, saveData: isDataSaver() })) return undefined;
    const id = window.setInterval(() => {
      const el = track.current;
      if (!el || paused.current || document.hidden) return;
      const w = slideSize();
      if (!w) return;
      const next = nextIndex(indexFromScroll(el.scrollLeft, w, count), count);
      if (next === null) return;
      const rtl = document.dir === 'rtl' || getComputedStyle(el).direction === 'rtl';
      el.scrollTo({ left: (rtl ? -1 : 1) * next * (w + GAP), behavior: 'smooth' });
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [count, slideSize]);

  useEffect(() => {
    if (items && items[index]) promotionsApi.track(items[index].id, 'view');
  }, [items, index]);

  if (items === null) return <div className={styles.skeleton} aria-hidden="true" />;
  if (items.length === 0) return null;

  return (
    <section className={styles.wrap} aria-label="العروض">
      <div
        ref={track}
        className={`${styles.track} ${items.length === 1 ? styles.single : ''}`}
        onScroll={onScroll}
        onPointerDown={() => { paused.current = true; }}
        onPointerUp={() => { paused.current = false; }}
        onMouseEnter={() => { paused.current = true; }}
        onMouseLeave={() => { paused.current = false; }}
      >
        {items.map((p) => (
          <div key={p.id} className={styles.slide}>
            <PromoBanner
              promo={p}
              size={large ? 'lg' : 'sm'}
              href={promoHref(p, whatsapp)}
              onClick={() => promotionsApi.track(p.id, 'click')}
            />
          </div>
        ))}
      </div>
      {items.length > 1 ? (
        <div className={styles.dots} aria-hidden="true">
          {items.map((p, i) => <span key={p.id} className={`${styles.dot} ${i === index ? styles.dotOn : ''}`} />)}
        </div>
      ) : null}
    </section>
  );
}

PromoCarousel.propTypes = { placement: PropTypes.string.isRequired, whatsapp: PropTypes.string };

/** home_strip announcement (36px). */
export function PromoStrip({ placement = 'home_strip', whatsapp }) {
  const items = usePromotions(placement);
  useEffect(() => {
    if (items && items[0]) promotionsApi.track(items[0].id, 'view');
  }, [items]);
  if (!items || items.length === 0) return null;
  const p = items[0];
  return <PromoBanner promo={p} variant="strip" href={promoHref(p, whatsapp)} onClick={() => promotionsApi.track(p.id, 'click')} />;
}
PromoStrip.propTypes = { placement: PropTypes.string, whatsapp: PropTypes.string };

/** One in-list promo spanning the full grid row (store_inline). */
export function PromoInline({ placement = 'store_inline', whatsapp }) {
  const items = usePromotions(placement);
  useEffect(() => {
    if (items && items[0]) promotionsApi.track(items[0].id, 'view');
  }, [items]);
  if (!items || items.length === 0) return null;
  const p = items[0];
  return <PromoBanner promo={p} href={promoHref(p, whatsapp)} onClick={() => promotionsApi.track(p.id, 'click')} />;
}
PromoInline.propTypes = { placement: PropTypes.string, whatsapp: PropTypes.string };
