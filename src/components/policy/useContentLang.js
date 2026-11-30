import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

const KEY = 'wex_content_lang';

/** Reads ?lang=ar|en, then the saved choice, then Arabic (the default). */
export function readContentLang(search, storage) {
  const q = new URLSearchParams(search).get('lang');
  if (q === 'en' || q === 'ar') return q;
  try {
    const saved = storage?.getItem(KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // storage blocked
  }
  return 'ar';
}

/** Language of the policy pages: URL first (so a Play reviewer can open ?lang=en), then the saved toggle. */
export function useContentLang() {
  const [params, setParams] = useSearchParams();
  const lang = readContentLang(params.toString(), typeof localStorage === 'undefined' ? null : localStorage);
  const setLang = useCallback((next) => {
    try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ }
    const p = new URLSearchParams(params);
    p.set('lang', next);
    setParams(p, { replace: true });
  }, [params, setParams]);
  useEffect(() => {
    const prev = document.documentElement.getAttribute('lang');
    return () => { if (prev) document.documentElement.setAttribute('lang', prev); };
  }, []);
  return [lang, setLang];
}
