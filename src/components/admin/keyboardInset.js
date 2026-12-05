import { useEffect } from 'react';

/**
 * Where the on-screen keyboard is, from the visual viewport (pure, testable).
 * inset  = pixels of the layout viewport the keyboard covers; an action bar placed at `bottom: inset` sits right above it.
 * mode   = 'closed' | 'open' (bar above the keyboard) | 'small' (too little room: the bar goes inline at the end of the form).
 */
export const KEYBOARD_MIN_INSET = 120;
export const KEYBOARD_MIN_USABLE = 340;

export function keyboardState({ innerHeight, vvHeight, vvTop = 0 }) {
  const inset = Math.max(0, Math.round(innerHeight - vvHeight - vvTop));
  if (inset < KEYBOARD_MIN_INSET) return { mode: 'closed', inset: 0 };
  return { mode: vvHeight < KEYBOARD_MIN_USABLE ? 'small' : 'open', inset };
}

/** Applies the state to <html data-kbd> and --kb-inset; CSS (admin.css) moves every action bar. The bar is never hidden. */
export function applyKeyboardState(root, s) {
  if (root.dataset.kbd !== s.mode) root.dataset.kbd = s.mode;
  const v = `${s.inset}px`;
  if (root.style.getPropertyValue('--kb-inset') !== v) root.style.setProperty('--kb-inset', v);
}

export default function useKeyboardInset() {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return undefined;
    const root = document.documentElement;
    let raf = 0;
    const update = () => {
      raf = 0;
      applyKeyboardState(root, keyboardState({ innerHeight: window.innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop }));
    };
    const schedule = () => { if (!raf) raf = window.requestAnimationFrame(update); };
    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
    update();
    return () => {
      vv.removeEventListener('resize', schedule);
      vv.removeEventListener('scroll', schedule);
      if (raf) window.cancelAnimationFrame(raf);
      delete root.dataset.kbd;
      root.style.removeProperty('--kb-inset');
    };
  }, []);
}
