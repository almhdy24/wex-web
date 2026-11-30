import { getProductImageUrl } from './formatters';

/**
 * Responsive sources for a product image. The API sends `variants` {w480, w960, w1600, card_webp} (paths)
 * on every image; older rows have only `path` / `thumb_path`, which stay the fallback.
 * @typedef {{path?: string, thumb_path?: string|null, card_path?: string|null, variants?: Record<string,string>|null}} ApiImage
 * @param {ApiImage|null|undefined} img
 */
export function imageSources(img) {
  if (!img) return { src: null, srcSet: undefined, full: null, card: null };
  const v = img.variants && typeof img.variants === 'object' ? img.variants : {};
  const url = (p) => (p ? getProductImageUrl(p) : null);
  const w480 = url(v.w480);
  const w960 = url(v.w960);
  const w1600 = url(v.w1600);
  const fallback = url(img.path) || url(img.thumb_path);
  const set = [w480 && `${w480} 480w`, w960 && `${w960} 960w`, w1600 && `${w1600} 1600w`].filter(Boolean);
  return {
    src: w960 || w1600 || fallback,
    srcSet: set.length > 1 ? set.join(', ') : undefined,
    full: w1600 || fallback,
    card: url(v.card_webp) || url(img.card_path) || w480 || url(img.thumb_path) || fallback,
    thumb: w480 || url(img.thumb_path) || fallback,
  };
}
