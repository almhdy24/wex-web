/**
 * Banner carousel layout contract, identical on the app, the storefront and the admin preview.
 * The page provides the 16px margin; the carousel track sits inside it and adds no padding of its own.
 * One banner: full width. Two or more: the active card starts at the margin (snap start), the next card
 * peeks PEEK px from the end edge (the left edge in RTL), GAP px between cards, never overlapping.
 */
export const PAGE_MARGIN = 16;
export const PEEK = 24;
export const GAP = 8;
export const AUTOPLAY_MS = 6000;
export const LOOP_MIN = 3;
export const TEXT_MIN_H = 132;
export const TEXT_MAX_H = 200;
export const TEXT_GAP = 16;
export const PHONE_REFERENCE_WIDTH = 375;

/** Inline size of the track for a viewport (page margin on both sides). */
export function trackWidth(viewport) {
  return viewport - 2 * PAGE_MARGIN;
}

/** Inline size of one slide inside a track of `track` px. */
export function slideWidth(track, count) {
  return count <= 1 ? track : track - PEEK - GAP;
}

/** Distance of slide `i` from the start edge of the track content. */
export function slideStart(i, slide) {
  return i * (slide + GAP);
}

/** Active index from the scroll offset; |scrollLeft| keeps it correct for RTL (negative) and LTR (positive). */
export function indexFromScroll(scrollLeft, slide, count) {
  const i = Math.round(Math.abs(scrollLeft) / (slide + GAP));
  return Math.max(0, Math.min(count - 1, i));
}

/** Next index for autoplay, or null when it should stop (one banner, or the last of two). */
export function nextIndex(index, count) {
  if (count < 2) return null;
  if (index + 1 < count) return index + 1;
  return count >= LOOP_MIN ? 0 : null;
}

export function autoplayAllowed({ count, reducedMotion, saveData }) {
  return count >= 2 && !reducedMotion && !saveData;
}
