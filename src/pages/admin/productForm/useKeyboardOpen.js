import { useEffect, useState } from 'react';

const TEXTY = 'input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select,[contenteditable=true]';

/**
 * True while a text field has focus on a phone-sized touch screen (the on-screen keyboard is up).
 * The form uses it to un-stick the section nav and tuck the save bar away so the focused field stays visible.
 */
export default function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const phone = () => window.matchMedia('(max-width: 767px)').matches && window.matchMedia('(pointer: coarse)').matches;
    let t;
    const onIn = (e) => { if (phone() && e.target?.matches?.(TEXTY)) { window.clearTimeout(t); setOpen(true); } };
    const onOut = () => { window.clearTimeout(t); t = window.setTimeout(() => setOpen(false), 120); };
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => { document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); window.clearTimeout(t); };
  }, []);
  return open;
}
