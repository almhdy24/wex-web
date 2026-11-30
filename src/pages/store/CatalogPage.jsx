import React, { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { productsApi } from '../../api/products';
import { catalogApi } from '../../api/catalog';
import ProductCard from '../../components/products/ProductCard';
import { PromoInline } from '../../components/promo/PromoCarousel';
import { ProductCardSkeleton } from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import Sheet from '../../components/common/Sheet';
import Button from '../../components/common/Button';
import Chip from '../../components/common/Chip';
import Page from '../../components/common/Page';
import AppBar from '../../components/common/AppBar';
import SearchBox from '../../components/store/SearchBox';
import FacetFilters, { CONDITION_OPTIONS } from '../../components/store/FacetFilters';
import NoResults, { CATEGORY_LINKS } from '../../components/store/NoResults';
import { useCursorList } from '../../hooks/useCursorList';
import { useFacets } from '../../hooks/useFacets';
import { describeApiError } from '../../api/errorMapper';
import { formatSdg } from '../../utils/formatters';
import {
  parseCatalogQuery, serializeCatalogQuery, toListParams, catalogKey, activeFilterChips,
  countActiveFilters, clearFilters, SORTS,
} from '../../utils/catalogQuery';
import { Stagger } from '../../motion';
import { pluralAr } from '../../utils/pluralAr';
import styles from './CatalogPage.module.css';

const PAGE_SIZE = 12;

const SORT_LABELS = {
  newest: 'الأحدث',
  price_asc: 'الأقل سعرًا',
  price_desc: 'الأعلى سعرًا',
  featured: 'المميّز أولًا',
};

const POPULAR_BRANDS = ['Dell', 'Lenovo', 'HP', 'Apple', 'Acer', 'Asus'];

export function formatResultsCount(count) {
  if (count === 0) return 'لا توجد نتائج';
  if (count === 1) return 'نتيجة واحدة';
  return pluralAr(count, {
    two: 'نتيجتان',
    few: 'نتائج',
    many: 'نتيجة',
    one: 'نتيجة',
  });
}

const money = (n) => formatSdg(Math.round(n));

/** Store page: URL-synced facet filters, sort, cursor pagination ("تحميل المزيد"), loading/empty/error states. */
export default function CatalogPage({ initialProducts = null, initialLoading = null } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const state = useMemo(() => parseCatalogQuery(new URLSearchParams(paramsKey)), [paramsKey]);
  const key = catalogKey(state);

  // Facet and sort ticks replace the history entry (Back leaves the page); a search or category is a new place.
  const setState = useCallback((next, { push = false } = {}) => {
    setSearchParams(serializeCatalogQuery(next), { replace: !push });
  }, [setSearchParams]);

  // Brands for the filter (one cached request); falls back to the common ones.
  const [brands, setBrands] = useState(POPULAR_BRANDS);
  React.useEffect(() => {
    let alive = true;
    catalogApi.getBrands()
      .then((res) => {
        const list = (res?.data || []).map((b) => b.name).filter(Boolean);
        if (alive && list.length) setBrands(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Product pages: cursor based, only on the shopper's tap.
  const seeded = initialProducts !== null && initialLoading !== true
    ? { items: initialProducts, nextCursor: null, hasMore: false, total: initialProducts.length }
    : null;
  const fetchPage = useCallback(async (cursor, signal) => {
    const res = await productsApi.getProducts(toListParams(state, { cursor, limit: PAGE_SIZE }), { signal });
    return {
      items: Array.isArray(res?.data) ? res.data : [],
      nextCursor: res?.meta?.next_cursor ?? null,
      hasMore: Boolean(res?.meta?.has_more),
      total: typeof res?.meta?.total === 'number' ? res.meta.total : null,
    };
    // `key` is the identity of `state`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const list = useCursorList(fetchPage, key, { initial: seeded });

  // Facets for the applied state (counts, chip labels). Skipped when the page is seeded (server render/tests).
  const applied = useFacets(state, { enabled: seeded === null });
  const chips = activeFilterChips(state, applied.facets, {
    conditionLabel: (v) => CONDITION_OPTIONS.find((o) => o.value === v)?.label || v,
    categoryLabel: (v) => CATEGORY_LINKS.find((c) => c.id === v)?.label || v,
    money,
  });
  const activeCount = countActiveFilters(state);

  // Mobile sheet: edits a draft, applied with one tap. Facets for the draft are fetched (debounced) so the
  // counts and the "show N results" button match what the shopper has ticked.
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(state);
  const draftFacets = useFacets(draft, { enabled: sheetOpen, debounceMs: 350 });
  const openSheet = () => {
    setDraft(state);
    setSheetOpen(true);
  };
  const applyDraft = () => {
    setState({ ...draft, q: state.q });
    setSheetOpen(false);
  };

  const hasMore = list.hasMore;
  const totalKnown = list.total;
  const shownCount = list.items.length;
  const resultText = list.loading
    ? 'جارٍ تحميل النتائج ...'
    : totalKnown !== null
      ? formatResultsCount(totalKnown)
      : hasMore ? `${shownCount}+ نتيجة` : formatResultsCount(shownCount);

  const err = list.error ? describeApiError(list.error, 'تعذر تحميل الأجهزة. تحقق من الاتصال ثم أعد المحاولة.') : null;
  const moreErr = list.loadMoreError ? describeApiError(list.loadMoreError, 'تعذر تحميل المزيد. أعد المحاولة.') : null;

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" overlap={62} title="الأجهزة" showBack={true} backTo="/" showCart={true} />

      <Page padded={false} className={styles.container}>
        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label="تصفية الأجهزة">
            <div className={styles.sidebarHead}>
              <h2 className={styles.sidebarTitle}>تصفية</h2>
              {activeCount > 0 && (
                <button type="button" onClick={() => setState(clearFilters(state))} className={styles.linkBtn}>
                  مسح الكل
                </button>
              )}
            </div>
            <FacetFilters state={state} facets={applied.facets} loading={applied.loading} brands={brands} onChange={setState} idPrefix="side" />
          </aside>

          <div className={styles.main}>
            <div className={styles.search}>
              <SearchBox value={state.q} onSearch={(q) => setState({ ...state, q }, { push: true })} />
            </div>

            <div className={styles.controlsBar}>
              <div className={styles.typeChipsRow} role="group" aria-label="نوع الأجهزة">
                <Chip size="sm" selected={!state.category} aria-pressed={!state.category} onClick={() => setState({ ...state, category: '', type: '' }, { push: true })}>الكل</Chip>
                {CATEGORY_LINKS.map((c) => (
                  <Chip key={c.id} size="sm" selected={state.category === c.id} aria-pressed={state.category === c.id}
                    onClick={() => setState({ ...state, category: c.id, type: '' }, { push: true })}>
                    {c.label}
                  </Chip>
                ))}
              </div>
              <button
                type="button"
                onClick={openSheet}
                className={`${styles.filterButton} ${activeCount > 0 ? styles.filterButtonActive : ''}`}
                aria-haspopup="dialog"
              >
                <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>تصفية</span>
                {activeCount > 0 && <span className={styles.filterBadge}>{activeCount}</span>}
              </button>
            </div>

            <div className={styles.resultBar}>
              <span className={styles.resultCount} role="status" aria-live="polite">{resultText}</span>
              <label className={styles.sort}>
                <span className={styles.sortLabel}>الترتيب</span>
                <select value={state.sort} onChange={(e) => setState({ ...state, sort: e.target.value })} className={styles.sortSelect}>
                  {SORTS.map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
                </select>
              </label>
            </div>

            {chips.length > 0 && (
              <div className={styles.activeChips} role="group" aria-label="التصفية الحالية">
                {chips.map((c) => (
                  <Chip key={c.id} size="sm" selected onClick={() => setState(c.next)} aria-label={`إزالة ${c.label}`}>
                    <bdi>{c.label}</bdi>
                  </Chip>
                ))}
                <button type="button" className={styles.linkBtn} onClick={() => setState(clearFilters(state))}>مسح الكل</button>
              </div>
            )}

            {list.loading ? (
              <div className={styles.grid} aria-busy="true">
                {Array.from({ length: 6 }).map((_, i) => <ProductCardSkeleton key={i} />)}
              </div>
            ) : err ? (
              <ErrorState message={err.message} onRetry={list.retry} />
            ) : list.items.length === 0 ? (
              <NoResults query={state.q} onClear={() => setState(clearFilters(state))} />
            ) : (
              <>
                <Stagger className={styles.grid}>
                  {list.items.map((product, idx) => (
                    <React.Fragment key={product.id}>
                      <ProductCard product={product} index={idx} />
                      {(idx + 1) % 8 === 0 ? (
                        <div className={styles.inlinePromo}><PromoInline placement="web_inline" /></div>
                      ) : null}
                    </React.Fragment>
                  ))}
                </Stagger>
                <div className={styles.more}>
                  {totalKnown !== null && (
                    <p className={styles.moreInfo}>
                      {`عرض ${shownCount} من ${totalKnown}`}
                    </p>
                  )}
                  {moreErr && <p className={styles.moreError} role="alert">{moreErr.message}</p>}
                  {hasMore && (
                    <Button variant="secondary" onClick={list.loadMore} disabled={list.loadingMore} className={styles.moreBtn}>
                      {list.loadingMore ? 'جارٍ التحميل ...' : moreErr ? 'إعادة المحاولة' : 'تحميل المزيد'}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <Sheet
          isOpen={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="تصفية"
          footer={
            <div className={styles.sheetActions}>
              <Button variant="primary" size="lg" onClick={applyDraft} className={styles.applyBtn}>
                {draftFacets.total ? `عرض ${draftFacets.total} نتيجة` : 'تطبيق'}
              </Button>
              <Button variant="outline" size="lg" onClick={() => setDraft(clearFilters(draft))} className={styles.resetDraftBtn}>
                مسح
              </Button>
            </div>
          }
        >
          <div className={styles.sheetContent}>
            {draftFacets.error && (
              <p className={styles.moreError} role="alert">
                {draftFacets.error.status === 0
                  ? 'لا يوجد اتصال. يمكنك تطبيق التصفية وتظهر الأعداد عند عودة الاتصال.'
                  : 'تعذر تحديث الأعداد. يمكنك تطبيق التصفية على أي حال.'}
              </p>
            )}
            <FacetFilters state={draft} facets={draftFacets.facets} loading={draftFacets.loading} brands={brands} onChange={setDraft} idPrefix="sheet" />
          </div>
        </Sheet>
      </Page>
    </div>
  );
}
