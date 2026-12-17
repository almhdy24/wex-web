import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Check, Heart, GitCompare, Share2, MessageCircle, MapPin, Truck, Package } from 'lucide-react';
import { productsApi } from '../../api/products';
import { shopApi } from '../../api/shop';
import { catalogApi } from '../../api/catalog';
import { describeApiError } from '../../api/errorMapper';
import { getConditionLabel } from '../../utils/formatters';
import { useCart } from '../../context/CartContext';
import { useCompare } from '../../context/CompareContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useToast } from '../../context/ToastContext';
import { useAppConfig, flagOn } from '../../hooks/useAppConfig';
import { useSpecSchema } from '../../hooks/useSpecSchema';
import AppBar from '../../components/common/AppBar';
import Button from '../../components/common/Button';
import Page from '../../components/common/Page';
import Money from '../../components/common/Money';
import Tag from '../../components/common/Tag';
import NoticeLine from '../../components/common/NoticeLine';
import StickyBar from '../../components/common/StickyBar';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import ProductGallery from '../../components/products/ProductGallery';
import ProductSpecs from '../../components/products/ProductSpecs';
import ConditionGrade from '../../components/products/ConditionGrade';
import AlertButton from '../../components/products/AlertButton';
import ProductCard from '../../components/products/ProductCard';
import { productLd, setJsonLd } from '../../utils/seo';
import { swrCache } from '../../utils/swrCache';
import { normalizeShopInfo, buildWhatsAppLink } from '../../utils/shopSettings';
import { buildSpecRows } from '../../utils/productSpecs';
import { groupSpecs, keySpecs } from '../../utils/specGroups';
import { imageSources } from '../../utils/imageVariants';
import { addRecentlyViewed, getRecentlyViewed } from '../../utils/localList';
import { formatDaysAr, formatHoursAr } from '../../utils/arabicDuration';
import { t as copy } from '../../utils/strings';
import { isDataSaver } from '../../utils/dataSaver';
import { specSummary } from '../../utils/specSummary';
import styles from './ProductDetailPage.module.css';

/** Specs for the page: schema groups from the label map, or flat legacy rows for older products. */
export function buildSpecGroups(product, fields) {
  if (!product) return [];
  const map = product.specs;
  // Spec maps from the schema engine are keyed by Arabic labels; maps with English keys (cpu, ram, power ...)
  // are legacy rows that buildSpecRows labels and filters.
  const keys = map && typeof map === 'object' && !Array.isArray(map) ? Object.keys(map) : [];
  if (keys.length > 0 && !keys.some((k) => /^[a-z][a-z0-9_]*$/i.test(k))) {
    return groupSpecs(map, fields);
  }
  const rows = buildSpecRows(product).filter((r) => r.value).map((r) => ({ label: r.label, value: String(r.value), chips: null }));
  return rows.length ? [{ group: 'basic', title: 'المواصفات', rows }] : [];
}

function RelatedRow({ id, title, items }) {
  if (!items.length) return null;
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionTitle}>{title}</h2>
      {items.length === 1 ? (
        <div className={styles.rowSingle}><ProductCard product={items[0]} index={0} /></div>
      ) : (
        <div className={styles.row}>
          {items.map((rel, idx) => (
            <div key={rel.id} className={styles.rowCard}><ProductCard product={rel} index={idx} /></div>
          ))}
        </div>
      )}
    </section>
  );
}

// Each slug owns its own cache, selection and in-flight responses.
export default function ProductDetailPage(props) {
  const { slug } = useParams();
  return <ProductDetail key={slug} {...props} />;
}

function ProductDetail({
  initialProduct = null,
  initialShopInfo = null,
  initialShippingZones = null,
  initialLoading = null,
  initialRelated = null,
} = {}) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { addToCompare, removeFromCompare, isInCompare } = useCompare();
  const { toggleFavorite, isFavorite } = useFavorites();
  const toast = useToast();
  const { config } = useAppConfig();

  const cacheKey = slug ? `pdp_${slug}` : null;
  const cached = cacheKey ? swrCache.get(cacheKey) : null;

  const [product, setProduct] = useState(() => initialProduct || cached?.data?.product || null);
  const [shopInfo, setShopInfo] = useState(() => {
    const raw = initialShopInfo || cached?.data?.shopInfo;
    return raw ? normalizeShopInfo(raw) : null;
  });
  const [shippingZones, setShippingZones] = useState(() => initialShippingZones || cached?.data?.shippingZones || []);
  const [priceInView, setPriceInView] = useState(true);
  const priceRef = useRef(null);
  const [loading, setLoading] = useState(initialLoading ?? (initialProduct === null && !cached?.data?.product));
  const [error, setError] = useState(null);
  const [isAdded, setIsAdded] = useState(false);
  const [related, setRelated] = useState(initialRelated || []);
  const [viewed, setViewed] = useState([]);

  const schema = useSpecSchema(product ? (product.subcategory || product.type) : null);

  // Related devices: one cached request per product, skipped in Data Saver. Asked by the URL slug right away, in
  // parallel with the product itself (it used to wait for the product response: one extra round trip).
  const productSlug = slug || product?.slug || null;
  useEffect(() => {
    if (initialRelated !== null || !productSlug || isDataSaver()) return undefined;
    const controller = new AbortController();
    catalogApi.getRelated(productSlug, { signal: controller.signal })
      .then((res) => setRelated(Array.isArray(res?.data) ? res.data.filter((p) => p && p.slug !== productSlug).slice(0, 8) : []))
      .catch(() => {
        // optional section: it simply does not appear
      });
    return () => controller.abort();
  }, [productSlug, initialRelated]);

  // Recently viewed (localStorage): read the others first, then record this one.
  const productId = product?.id ?? null;
  useEffect(() => {
    if (!productId) return;
    setViewed(getRecentlyViewed().filter((p) => p.id !== productId).slice(0, 8));
    addRecentlyViewed(product);
    // `product` identity changes with every fetch; the id is the real key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  // JSON-LD: public fields only (see utils/seo.productLd).
  useEffect(() => {
    if (!product) return undefined;
    const src = imageSources(product.images?.[0] || product.image);
    const data = productLd(product, src.full);
    const clearProduct = setJsonLd('ld-product', data);
    const origin = window.location.origin;
    const clearCrumbs = setJsonLd('ld-breadcrumbs', data && {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'المتجر', item: `${origin}/products` },
        { '@type': 'ListItem', position: 3, name: product.name, item: data.offers.url },
      ],
    });
    if (product.name) document.title = `${product.name} | ويكس تكنولوجي`;
    return () => { clearProduct(); clearCrumbs(); };
  }, [product]);

  const loadData = useCallback(() => {
    if (initialProduct !== null) return undefined;
    const hasCached = Boolean(cacheKey && swrCache.get(cacheKey)?.data?.product);
    if (!hasCached) setLoading(true);
    setError(null);
    const controller = new AbortController();
    Promise.all([
      productsApi.getProductDetail(slug, { signal: controller.signal }),
      shopApi.getShop({ signal: controller.signal }).catch(() => ({ data: null })),
      productsApi.getShippingZones({ signal: controller.signal }).catch(() => ({ data: [] })),
    ])
      .then(([prodRes, shopRes, zonesRes]) => {
        if (controller.signal.aborted) return;
        const freshProduct = prodRes?.data || null;
        const freshShop = shopRes?.data ? normalizeShopInfo(shopRes.data) : null;
        const freshZones = zonesRes?.data || [];
        setProduct(freshProduct);
        setShopInfo(freshShop);
        setShippingZones(freshZones);
        if (cacheKey) swrCache.set(cacheKey, { product: freshProduct, shopInfo: freshShop, shippingZones: freshZones });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        if (!hasCached) setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, initialProduct, cacheKey]);

  useEffect(() => {
    const cleanup = loadData();
    return () => cleanup?.();
  }, [loadData]);

  useEffect(() => {
    const el = priceRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setPriceInView(entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [product]);

  const groups = useMemo(() => buildSpecGroups(product, schema.fields), [product, schema.fields]);

  if (loading) {
    return (
      <Page className={styles.container}>
        <div className={styles.loadingBox} aria-busy="true" aria-label="جارٍ تحميل الجهاز">
          <Skeleton className={styles.loadingStage} borderRadius="var(--radius-card)" />
          <Skeleton height="28px" width="80%" />
          <Skeleton height="28px" width="45%" />
          <Skeleton height="96px" borderRadius="var(--radius-control)" />
        </div>
      </Page>
    );
  }

  const status = error?.status;
  if (status === 404 || (!product && !error)) {
    return (
      <Page className={styles.container}>
        <EmptyState
          icon={Package}
          title="المنتج غير متوفر"
          description="هذا الجهاز غير موجود. ربما بيع أو أن الرابط غير صحيح."
          action={<Button variant="primary" onClick={() => navigate('/products')}>تصفّح الأجهزة</Button>}
        />
      </Page>
    );
  }
  if (error || !product) {
    return (
      <Page className={styles.container}>
        <ErrorState title="تعذر تحميل الجهاز" message={describeApiError(error, 'تعذر تحميل بيانات الجهاز. تحقق من الاتصال ثم أعد المحاولة.').message} onRetry={loadData} />
      </Page>
    );
  }

  const fav = isFavorite(product.id);
  const inComp = isInCompare(product.id);
  const outOfStock = product.stock_status === 'out_of_stock' || product.stock_quantity === 0;
  const ordersDisabled = shopInfo?.orders_enabled === false;
  const stockCount = typeof product.stock_quantity === 'number' ? product.stock_quantity : null;
  const conditionLabel = getConditionLabel(product.condition);
  const saving = Number(product.compare_at_sdg) > Number(product.price_sdg) ? Math.round(Number(product.compare_at_sdg) - Number(product.price_sdg)) : 0;
  const supportDays = Number(product.warranty_days) > 0 ? Number(product.warranty_days) : 0;
  const keyRows = keySpecs(groups, 6);

  const zonesText = shippingZones.length > 0 ? shippingZones.map((z) => z.zone_name || z.name).join('، ') : 'حسب مناطق التوصيل المتاحة عند إتمام الطلب';
  const pageUrl = typeof window !== 'undefined' ? `${window.location.origin}/products/${encodeURIComponent(product.slug)}` : '';
  const waNumber = config.whatsapp_number || shopInfo?.whatsapp || '';
  const waAsk = buildWhatsAppLink(waNumber, copy('product.askMessage', { name: product.name }) + `\n${pageUrl}`);

  const handleAdd = () => {
    if (outOfStock || ordersDisabled) return;
    addItem(product, 1);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 700);
    toast.success({ title: copy('cart.added'), action: { label: copy('cart.view'), onClick: () => navigate('/cart') }, dedupeKey: `cart-${product.id}` });
  };
  const handleCompare = () => {
    if (inComp) removeFromCompare(product.id);
    else addToCompare(product);
  };
  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: product.name, url: pageUrl });
      } catch {
        // cancelled by the shopper
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast.success('نُسخ الرابط');
    } catch {
      toast.error('تعذر نسخ الرابط من هذا المتصفح.');
    }
  };

  const showAlerts = flagOn(config, 'alerts');
  const showCompare = flagOn(config, 'compare');
  const showWishlist = flagOn(config, 'wishlist');

  const summary = specSummary(product);
  const gradeInfo = (schema.grades || []).find((g) => g.value === product.condition_grade) || null;
  const conditionNotes = typeof product.condition_notes === 'string' ? product.condition_notes.trim() : '';
  const showCondition = Boolean(conditionLabel || gradeInfo || conditionNotes || supportDays > 0);
  const included = Array.isArray(product.included_items) ? product.included_items : [];
  const ctaDisabled = ordersDisabled;

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" overlap={56} title={product.name} titleAs="span" showBack={true} backTo="/products" showCart={true} />

      <Page className={styles.container}>
        <div className={styles.layout}>
          <div className={styles.media}>
            <ProductGallery
              images={product.images || (product.image ? [product.image] : [])}
              name={product.name}
              type={product.type || 'laptop'}
              actions={showWishlist ? (
                <button type="button" className={styles.heartBtn} onClick={() => toggleFavorite(product)} aria-pressed={fav}
                  aria-label={fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}>
                  <Heart size={20} strokeWidth={1.75} fill={fav ? 'var(--wex-danger)' : 'none'} stroke={fav ? 'var(--wex-danger)' : 'currentColor'} aria-hidden="true" />
                </button>
              ) : null}
            />
          </div>

          <div className={styles.info}>
            {/* 1. brand + title + one-line spec summary */}
            <header className={styles.titleBlock}>
              {product.brand?.name ? <p className={styles.brand}><bdi>{product.brand.name}</bdi></p> : null}
              <h1 className={styles.title} dir="auto">{product.name}</h1>
              {summary ? <p className={styles.summary} dir="auto">{summary}</p> : null}
            </header>

            {/* 2. price + price note */}
            <div className={styles.priceBlock}>
              <div className={styles.priceRow} ref={priceRef}>
                <Money value={product.price_sdg} size="xl" tone="navy" />
                {saving > 0 ? (
                  <>
                    <Money value={product.compare_at_sdg} size="sm" tone="inherit" strike />
                    <Tag tone="success">وفّر {saving.toLocaleString('en-US')} ج.س</Tag>
                  </>
                ) : null}
                {stockCount !== null && stockCount >= 1 && stockCount <= 2 && !outOfStock ? <Tag tone="warning">{copy(`stock.left.${stockCount}`)}</Tag> : null}
              </div>
              <NoticeLine variant="secondary" className={styles.notice}>{copy('product.priceNote', { duration: formatHoursAr(config.price_lock_hours) })}</NoticeLine>
            </div>

            {/* 3. condition chips */}
            {conditionLabel || product.condition_grade ? (
              <a className={styles.metaRow} href="#pdp-condition" aria-label={`${conditionLabel || ''} ${gradeInfo?.label || ''}. عرض تفاصيل الحالة`.replace(/\s+/g, ' ').trim()}
                onClick={(e) => { const el = document.getElementById('pdp-condition'); if (el) { e.preventDefault(); el.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); } }}>
                {conditionLabel ? <Tag tone="neutral">{conditionLabel}</Tag> : null}
                <ConditionGrade grade={product.condition_grade} grades={schema.grades} />
              </a>
            ) : null}

            {/* 4. ONE compact row: three equal chip buttons */}
            <div className={styles.chipRow}>
              {!outOfStock && showAlerts ? <AlertButton product={product} type="price_drop" className={styles.alertLight} /> : null}
              {showCompare ? (
                <button type="button" className={`${styles.chipBtn} ${inComp ? styles.chipBtnOn : ''}`} onClick={handleCompare} aria-pressed={inComp}>
                  <GitCompare size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy('product.compare')}</span>
                </button>
              ) : null}
              <button type="button" className={styles.chipBtn} onClick={handleShare}>
                <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{copy('product.share')}</span>
              </button>
            </div>

            {/* 5. condition card: grade explainer + the shop's condition notes */}
            {showCondition ? (
              <section className={`${styles.section} ${styles.card}`} aria-labelledby="pdp-condition">
                <h2 id="pdp-condition" className={styles.sectionTitle}>{copy('product.section.condition')}</h2>
                {conditionLabel && !gradeInfo?.explain && !conditionNotes ? <p className={styles.cardText}>{conditionLabel}</p> : null}
                {gradeInfo?.explain ? <p className={styles.cardText}><strong>{gradeInfo.label}</strong>{': '}{gradeInfo.explain}</p> : null}
                {conditionNotes ? <p className={styles.cardText}>{conditionNotes}</p> : null}
                {supportDays > 0 ? <p className={styles.support}>دعم بعد البيع لمدة {formatDaysAr(supportDays)}</p> : null}
              </section>
            ) : null}

            {/* 6. included */}
            {included.length > 0 ? (
              <section className={styles.section} aria-labelledby="pdp-included">
                <h2 id="pdp-included" className={styles.sectionTitle}>{copy('product.section.included')}</h2>
                <ul className={styles.list}>
                  {included.map((it) => <li key={String(it)}>{String(it)}</li>)}
                </ul>
              </section>
            ) : null}

            {/* 7. specs: key grid first, then the grouped table */}
            <section className={styles.section} aria-labelledby="pdp-specs">
              <h2 id="pdp-specs" className={styles.sectionTitle}>{copy('product.section.specs')}</h2>
              <ProductSpecs groups={groups} keyRows={keyRows} />
            </section>

            {/* 8. how to order */}
            <section className={styles.section} aria-labelledby="pdp-how">
              <h2 id="pdp-how" className={styles.sectionTitle}>{copy('product.section.howto')}</h2>
              <ol className={styles.steps}>
                {[1, 2, 3, 4].map((n) => <li key={n}>{copy(`product.howto.${n}`)}</li>)}
              </ol>
            </section>

            {/* 9. pickup and delivery (from settings) */}
            <section className={styles.section} aria-labelledby="pdp-delivery">
              <h2 id="pdp-delivery" className={styles.sectionTitle}>{copy('product.section.pickup')}</h2>
              <div className={styles.card}>
                <div className={styles.cardHead}><MapPin size={18} strokeWidth={1.75} aria-hidden="true" /><strong>الاستلام من المحل</strong></div>
                <p className={styles.cardText}>الاستلام من {shopInfo?.address || 'المحل'}.{shopInfo?.business_hours ? ` ساعات العمل: ${shopInfo.business_hours}.` : ''}</p>
              </div>
              <div className={styles.card}>
                <div className={styles.cardHead}><Truck size={18} strokeWidth={1.75} aria-hidden="true" /><strong>التوصيل</strong></div>
                <p className={styles.cardText}>التوصيل متاح إلى {zonesText}. تُحتسب الرسوم حسب المنطقة.</p>
              </div>
            </section>

            {/* 10. sale note */}
            <p className={styles.saleNote}>{copy('product.saleNote')}</p>
            <p className={styles.returnNote}>{copy('product.returnNote')}</p>
          </div>
        </div>

        {/* 11. related */}
        {Array.isArray(product.accessories) && product.accessories.length > 0 ? (
          <RelatedRow id="pdp-accessories" title="ملحقات متوافقة" items={product.accessories} />
        ) : null}
        <RelatedRow id="pdp-related" title="أجهزة مشابهة" items={related} />
        <RelatedRow id="pdp-viewed" title={copy('home.sections.recent')} items={viewed} />

        {/* Sticky bar: [WhatsApp icon 48px] [CTA, flexible, min 160px, label always fully visible]; the price block
            only after the main price scrolled out of view */}
        <StickyBar className={styles.purchaseBar} innerClassName={styles.purchaseBarInner}>
          {outOfStock ? (
            showAlerts ? <AlertButton product={product} type="back_in_stock" className={styles.barFull} /> : <Button variant="secondary" disabled className={styles.barFull}>غير متوفر حاليًا</Button>
          ) : (
            <>
              {waAsk ? (
                <a className={styles.waBtn} href={waAsk} target="_blank" rel="noopener noreferrer" aria-label={copy('product.ask')} title={copy('product.askDevice')} data-testid="pdp-ask">
                  <MessageCircle size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span className={styles.waHint}>اسأل</span>
                </a>
              ) : null}
              {!priceInView ? (
                <div className={styles.barPrice}>
                  <Money value={product.price_sdg} size="sm" tone="navy" />
                  <span className={styles.barPriceSub}>{conditionLabel || ''}</span>
                </div>
              ) : null}
              <button
                type="button"
                className={`${styles.cta} ${isAdded ? styles.ctaAdded : ''}`}
                data-testid="pdp-cta"
                disabled={ctaDisabled}
                aria-busy={isAdded}
                onClick={handleAdd}
              >
                {isAdded ? <Check size={18} strokeWidth={2} aria-hidden="true" /> : <ShoppingCart size={18} strokeWidth={1.75} aria-hidden="true" />}
                <span className={styles.ctaLabel}>{ordersDisabled ? 'الطلب متوقف' : copy('product.addToCart')}</span>
              </button>
            </>
          )}
        </StickyBar>
      </Page>
    </div>
  );
}
