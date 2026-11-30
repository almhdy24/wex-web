import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Clock } from 'lucide-react';
import { catalogApi } from '../../api/catalog';
import { getProductUrl } from '../../utils/productUrl';
import { addRecentSearch, clearRecentSearches, getRecentSearches } from '../../utils/localList';
import { Skeleton } from '../common/Skeleton';
import styles from './SearchBox.module.css';

export const SUGGEST_DEBOUNCE_MS = 300;
export const SUGGEST_MIN_CHARS = 2;

/**
 * Search field with suggestions (GET /search/suggestions, debounced 300 ms, stale requests aborted).
 * Combobox pattern: ArrowUp/ArrowDown move through options, Enter picks, Escape closes.
 * With an empty field the recent searches (localStorage) are offered.
 *
 * @param {object} props
 * @param {string} [props.value] text shown in the field when the page owns the query
 * @param {(term: string) => void} [props.onSearch] default: go to /products?q=term
 * @param {string} [props.placeholder]
 * @param {string} [props.className]
 */
export default function SearchBox({ value = '', onSearch, placeholder = 'ابحث عن جهاز أو ماركة', className = '' }) {
  const navigate = useNavigate();
  const listId = useId();
  const rootRef = useRef(null);
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState({ products: [], brands: [] });
  const [recent, setRecent] = useState(() => getRecentSearches());

  useEffect(() => setText(value), [value]);

  const term = text.trim();
  const suggesting = term.length >= SUGGEST_MIN_CHARS;

  // Debounced suggestions. One request per pause in typing; the previous one is aborted.
  useEffect(() => {
    if (!suggesting || !open) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(() => {
      catalogApi.getSuggestions(term, { signal: controller.signal })
        .then((res) => {
          if (controller.signal.aborted) return;
          setData({ products: res?.data?.products || [], brands: res?.data?.brands || [] });
          setLoading(false);
        })
        .catch((err) => {
          if (controller.signal.aborted || err?.name === 'AbortError') return;
          setFailed(true);
          setLoading(false);
        });
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, suggesting, open]);

  // Close when focus or a click leaves the component.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const submit = useCallback((raw) => {
    const t = String(raw ?? '').trim();
    setOpen(false);
    if (!t) return;
    setRecent(addRecentSearch(t));
    if (onSearch) onSearch(t);
    else navigate(`/products?q=${encodeURIComponent(t)}`);
  }, [navigate, onSearch]);

  /** Options in display order. */
  const options = [];
  if (suggesting) {
    data.brands.forEach((b) => options.push({ id: `b${b.id}`, kind: 'brand', label: b.name, term: b.name, go: () => { setRecent(addRecentSearch(b.name)); setOpen(false); navigate(`/products?brand=${encodeURIComponent(b.name)}`); } }));
    data.products.forEach((p) => options.push({ id: `p${p.id}`, kind: 'product', label: p.name, go: () => { setRecent(addRecentSearch(term)); setOpen(false); navigate(getProductUrl(p)); } }));
    options.push({ id: 'all', kind: 'all', label: `عرض كل النتائج لـ «${term}»`, go: () => submit(term) });
  } else {
    recent.forEach((r) => options.push({ id: `r${r}`, kind: 'recent', label: r, go: () => { setText(r); submit(r); } }));
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!options.length) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && active >= 0 && options[active]) options[active].go();
      else submit(text);
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const showPanel = open && (suggesting || recent.length > 0);
  const activeId = active >= 0 && options[active] ? `${listId}-${options[active].id}` : undefined;
  const noMatches = suggesting && !loading && !failed && data.products.length === 0 && data.brands.length === 0;

  return (
    <div ref={rootRef} className={`${styles.root} ${className}`.trim()}>
      <form
        className={styles.field}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <Search size={20} strokeWidth={2} className={styles.icon} aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-label={placeholder}
          className={styles.input}
          value={text}
          placeholder={placeholder}
          enterKeyHint="search"
          autoComplete="off"
          dir="auto"
          onChange={(e) => {
            setText(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {text ? (
          <button type="button" className={styles.clear} aria-label="مسح البحث" onClick={() => { setText(''); setActive(-1); if (value) onSearch?.(''); }}>
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </form>

      {showPanel ? (
        <div className={styles.panel}>
          {!suggesting ? (
            <div className={styles.heading}>
              <span>عمليات البحث الأخيرة</span>
              <button type="button" className={styles.link} onClick={() => { clearRecentSearches(); setRecent([]); }}>مسح</button>
            </div>
          ) : null}
          {loading && suggesting ? (
            <div className={styles.loading} aria-busy="true">
              <Skeleton variant="text" />
              <Skeleton variant="text" width="70%" />
            </div>
          ) : null}
          {failed ? <p className={styles.note} role="status">تعذر تحميل الاقتراحات. اضغط Enter لعرض النتائج.</p> : null}
          {noMatches ? <p className={styles.note} role="status">لا توجد اقتراحات مطابقة.</p> : null}
          <ul id={listId} role="listbox" className={styles.list} aria-label={suggesting ? 'اقتراحات البحث' : 'عمليات البحث الأخيرة'}>
            {options.map((o, i) => (
              <li
                key={o.id}
                id={`${listId}-${o.id}`}
                role="option"
                aria-selected={i === active}
                className={`${styles.option} ${i === active ? styles.optionActive : ''} ${o.kind === 'all' ? styles.optionAll : ''}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={o.go}
              >
                {o.kind === 'recent' ? <Clock size={16} aria-hidden="true" className={styles.optionIcon} /> : null}
                {o.kind === 'brand' ? <span className={styles.kind}>ماركة</span> : null}
                <span className={styles.optionText} dir="auto">{o.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
