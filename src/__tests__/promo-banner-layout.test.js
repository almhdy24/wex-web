import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  PAGE_MARGIN, PEEK, GAP, AUTOPLAY_MS, LOOP_MIN, TEXT_MIN_H, TEXT_MAX_H, TEXT_GAP,
  trackWidth, slideWidth, slideStart, indexFromScroll, nextIndex, autoplayAllowed,
} from '../components/promo/bannerLayout';

const ROOT = resolve(__dirname, '..', '..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');
const bannerCss = read('src/components/promo/PromoBanner.module.css');
const carouselCss = read('src/components/promo/PromoCarousel.module.css');
const colorsCss = read('src/components/promo/promoColors.css');
const tokens = read('src/styles/tokens.css');

/** Body of the first rule whose selector list is exactly `sel` (whitespace-insensitive). */
function rule(css, sel) {
  const re = new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm');
  const m = css.match(re);
  return m ? m[1] : null;
}

describe('banner layout constants (identical on app, web and admin preview)', () => {
  it('has the contract numbers', () => {
    expect([PAGE_MARGIN, PEEK, GAP, AUTOPLAY_MS, LOOP_MIN]).toEqual([16, 24, 8, 6000, 3]);
    expect([TEXT_MIN_H, TEXT_MAX_H, TEXT_GAP]).toEqual([132, 200, 16]);
  });

  describe.each([320, 360, 412])('viewport %i', (vw) => {
    const track = trackWidth(vw);
    it('track is the viewport minus the page margin on both sides', () => expect(track).toBe(vw - 32));
    it('one banner is full width, no peek', () => expect(slideWidth(track, 1)).toBe(track));
    it.each([2, 3, 5])('%i banners: slide = track - peek - gap, never overlapping, peek is 24px', (n) => {
      const w = slideWidth(track, n);
      expect(w).toBe(track - PEEK - GAP);
      for (let i = 0; i < n - 1; i += 1) {
        expect(slideStart(i + 1, w) - (slideStart(i, w) + w)).toBe(GAP); // exactly the gap: no overlap, no drift
      }
      // active card at scroll position i: starts at the margin (0 inside the track), next card shows PEEK px
      expect(slideStart(1, w) - slideStart(0, w) + 0).toBe(w + GAP);
      expect(track - w - GAP).toBe(PEEK);
      expect(w).toBeGreaterThan(0);
    });
  });

  it('indexFromScroll uses |scrollLeft| so RTL negative offsets give the same index', () => {
    const w = 300;
    const step = w + GAP;
    expect(indexFromScroll(0, w, 3)).toBe(0);
    expect(indexFromScroll(-step, w, 3)).toBe(1);
    expect(indexFromScroll(step, w, 3)).toBe(1);
    expect(indexFromScroll(-2 * step - 3, w, 3)).toBe(2);
    expect(indexFromScroll(-99 * step, w, 3)).toBe(2); // clamped
  });

  it('loops only with 3+ banners; two banners advance once and stop', () => {
    expect(nextIndex(0, 2)).toBe(1);
    expect(nextIndex(1, 2)).toBeNull();
    expect(nextIndex(1, 3)).toBe(2);
    expect(nextIndex(2, 3)).toBe(0);
    expect(nextIndex(0, 1)).toBeNull();
  });

  it('autoplay is off for reduced motion, data saver and fewer than 2 banners', () => {
    expect(autoplayAllowed({ count: 3, reducedMotion: false, saveData: false })).toBe(true);
    expect(autoplayAllowed({ count: 3, reducedMotion: true, saveData: false })).toBe(false);
    expect(autoplayAllowed({ count: 3, reducedMotion: false, saveData: true })).toBe(false);
    expect(autoplayAllowed({ count: 1, reducedMotion: false, saveData: false })).toBe(false);
  });
});

describe('carousel CSS follows the constants', () => {
  const track = rule(carouselCss, '.track');
  const slide = rule(carouselCss, '.slide');
  it('track: 8px gap, snap start, no padding on the track', () => {
    expect(track).toMatch(/gap:\s*var\(--promo-gap\)/);
    expect(carouselCss).toMatch(new RegExp(`--promo-gap:\\s*${GAP}px`));
    expect(carouselCss).toMatch(new RegExp(`--promo-peek:\\s*${PEEK}px`));
    expect(track).toMatch(/scroll-padding-inline-start:\s*0/);
    expect(track).not.toMatch(/padding-inline:\s*[1-9]/);
    expect(track).toMatch(/scroll-snap-type:\s*x mandatory/);
  });
  it('slide: snap start, inline-size = 100% - peek - gap; single = 100%', () => {
    expect(slide).toMatch(/scroll-snap-align:\s*start/);
    expect(slide).not.toMatch(/center/);
    expect(slide).toMatch(/flex:\s*0 0 calc\(100% - var\(--promo-peek\) - var\(--promo-gap\)\)/);
    expect(rule(carouselCss, '.single .slide')).toMatch(/flex-basis:\s*100%/);
  });
  it('dots keep the DOM order (first dot on the right in RTL): no row-reverse or direction override', () => {
    const dots = rule(carouselCss, '.dots');
    expect(dots).toMatch(/display:\s*flex/);
    expect(dots).not.toMatch(/row-reverse|direction:/);
    expect(rule(carouselCss, '.dotOn')).toMatch(/inline-size:\s*20px/);
  });
  it('the home promo slot gives the 16px page margin (not 12)', () => {
    const home = read('src/pages/store/HomePage.module.css');
    expect(rule(home, '.promoSlot')).toMatch(/padding-inline:\s*16px/);
  });
});

describe('banner card sizing', () => {
  it('image templates are 2:1', () => {
    expect(rule(bannerCss, '.image, .split')).toMatch(/aspect-ratio:\s*2\s*\/\s*1/);
  });
  it('text template: content height 132 to 200, start aligned, no stretch/empty block under the button', () => {
    const t = rule(bannerCss, '.text');
    expect(t).toMatch(new RegExp(`min-block-size:\\s*${TEXT_MIN_H}px`));
    expect(t).toMatch(new RegExp(`max-block-size:\\s*${TEXT_MAX_H}px`));
    expect(bannerCss).not.toMatch(/172px/);
    expect(rule(bannerCss, '.footer')).not.toMatch(/margin-block-start:\s*auto/);
    expect(rule(bannerCss, '.footer')).toMatch(new RegExp(`margin-block-start:\\s*${TEXT_GAP}px`));
    expect(rule(bannerCss, '.body')).toMatch(/align-items:\s*flex-start/);
    expect(rule(bannerCss, '.body')).not.toMatch(/flex:\s*1/);
  });
  it('title max 2 lines, subtitle max 2 lines with ellipsis only there, card clips content', () => {
    expect(rule(bannerCss, '.banner')).toMatch(/overflow:\s*hidden/);
    const title = rule(bannerCss, '.title');
    expect(title).toMatch(/max-block-size:\s*56px/);
    expect(title).toMatch(/overflow:\s*hidden/);
    expect(title).not.toMatch(/line-clamp/);
    expect(rule(bannerCss, '.subtitle')).toMatch(/-webkit-line-clamp:\s*2/);
  });
  it('button never touches the card edge', () => {
    expect(rule(bannerCss, '.banner')).toMatch(/padding:\s*16px/);
  });
});

/* ---- colours: one set of tokens, WCAG contrast */
function varsOf(css) {
  const out = {};
  for (const m of css.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const all = { ...varsOf(tokens), ...varsOf(colorsCss) };
function resolveVar(v) {
  const m = v.match(/^var\(--([\w-]+)\)$/);
  return m ? resolveVar(all[m[1]]) : v;
}
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const hexes = (v) => resolveVar(v).match(/#[0-9a-fA-F]{6}/g) || [];

describe('banner colour tokens (dark, navy, gold, light)', () => {
  const themes = ['dark', 'navy', 'gold', 'light'];
  it('are defined once in promoColors.css and used by banner, preview and swatches', () => {
    themes.forEach((t) => {
      ['bg', 'fg', 'fg-soft', 'cta-bg', 'cta-fg'].forEach((k) => expect(colorsCss).toMatch(new RegExp(`--promo-${t}-${k}:`)));
      expect(bannerCss).toMatch(new RegExp(`var\\(--promo-${t}-bg\\)`));
    });
    expect(bannerCss).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    const form = read('src/pages/admin/AdminPromotionFormPage.jsx');
    expect(form).toMatch(/--promo-/);
  });
  it.each(themes)('%s: text, soft text and button text reach 4.5:1', (t) => {
    const bgs = hexes(all[`promo-${t}-bg`]);
    expect(bgs.length).toBeGreaterThan(0);
    bgs.forEach((bg) => {
      expect(ratio(hexes(all[`promo-${t}-fg`])[0], bg)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(hexes(all[`promo-${t}-fg-soft`])[0], bg)).toBeGreaterThanOrEqual(4.5);
    });
    expect(ratio(hexes(all[`promo-${t}-cta-fg`])[0], hexes(all[`promo-${t}-cta-bg`])[0])).toBeGreaterThanOrEqual(4.5);
  });
  it('light is a white card with a thin border (no sunken tint)', () => {
    expect(hexes(all['promo-light-bg'])[0].toUpperCase()).toBe('#FFFFFF');
    expect(rule(bannerCss, '.paper')).toMatch(/border:\s*1px solid var\(--promo-light-border\)/);
  });
});
