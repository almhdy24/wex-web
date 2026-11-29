import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { productLd, setJsonLd } from '../../utils/seo';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Check,
  Plus,
  Minus,
  Heart,
  GitCompare,
  Share2,
  MessageCircle,
  Maximize2,
  MapPin,
  Truck,
  Package,
  AlertCircle,
} from 'lucide-react';
import { productsApi } from '../../api/products';
import { shopApi } from '../../api/shop';
import { getProductImageUrl, getConditionLabel, formatSdg } from '../../utils/formatters';
import { useCart } from '../../context/CartContext';
import { useCompare } from '../../context/CompareContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useToast } from '../../context/ToastContext';
import { ProductTypeSvg } from '../../components/common';
import AppBar from '../../components/common/AppBar';
import BrandRibbons from '../../components/common/BrandRibbons';
import Button from '../../components/common/Button';
import Page from '../../components/common/Page';
import Lightbox from '../../components/common/Lightbox';
import Price from '../../components/common/Price';
import NoticeLine from '../../components/common/NoticeLine';
import Tabs from '../../components/common/Tabs';
import StickyBar from '../../components/common/StickyBar';
import Skeleton from '../../components/common/Skeleton';
import { swrCache } from '../../utils/swrCache';
import { normalizeShopInfo, buildWhatsAppShareLink, productShareText } from '../../utils/shopSettings';
import SpecValue from '../../utils/formatSpecValue';
import styles from './ProductDetailPage.module.css';
import { buildSpecRows } from '../../utils/productSpecs';
import ProductCard from '../../components/products/ProductCard';
import { isDataSaver } from '../../utils/dataSaver';

function getSpecPath(label = '', key = '') {
  const l = (label + ' ' + key).toLowerCase();
  if (l.includes('معالج') || l.includes('processor') || l.includes('cpu')) {
    return 'M8 8h8v8H8zM10 4v4M14 4v4M10 16v4M14 16v4M4 10h4M4 14h4M16 10h4M16 14h4';
  }
  if (l.includes('ذاكرة') || l.includes('ram')) {
    return 'M3 8h18v8H3zM7 8v8M11 8v8M15 8v8M6 19v-3M18 19v-3';
  }
  if (l.includes('تخزين') || l.includes('storage') || l.includes('ssd') || l.includes('hdd')) {
    return 'M4 6h16v5H4zM4 13h16v5H4zM7.5 8.5h.01M7.5 15.5h.01';
  }
  if (l.includes('شاشة') && (l.includes('كرت') || l.includes('gpu') || l.includes('graphics'))) {
    return 'M3 7h18v9H3zM3 19h6M14 11.5a2.5 2.5 0 1 0 0 .01';
  }
  if (l.includes('بطارية') || l.includes('battery')) {
    return 'M6 7h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM21 11v2';
  }
  if (l.includes('استلام') || l.includes('delivery')) {
    return 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z';
  }
  if (l.includes('شاشة') || l.includes('screen') || l.includes('display')) {
    return 'M3 5h18v11H3zM8 20h8M12 16v4';
  }
  return 'M3 5h18v11H3zM8 20h8M12 16v4';
}

export default function ProductDetailPage({
  initialProduct = null,
  initialShopInfo = null,
  initialShippingZones = null,
  initialLoading = null,
  initialTab = 'specs',
  initialRelated = null,
} = {}) {
  const { slug } = useParams();
  const navigate = useNavigate();

  const { addItem } = useCart();
  const { addToCompare, removeFromCompare, isInCompare } = useCompare();
  const { toggleFavorite, isFavorite } = useFavorites();
  const { success, error: toastError } = useToast();

  const cacheKey = slug ? `pdp_${slug}` : null;
  const cached = cacheKey ? swrCache.get(cacheKey) : null;

  const [product, setProduct] = useState(() => initialProduct || cached?.data?.product || null);
  const [shopInfo, setShopInfo] = useState(() => {
    const raw = initialShopInfo || cached?.data?.shopInfo;
    return raw ? normalizeShopInfo(raw) : null;
  });
  const [shippingZones, setShippingZones] = useState(() => initialShippingZones || cached?.data?.shippingZones || []);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(
    initialLoading ?? (initialProduct === null && !cached?.data?.product)
  );
  const [error, setError] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab); // 'specs' | 'delivery'
  const [isAdded, setIsAdded] = useState(false);
  const slideRefs = useRef([]);
  const [relatedProducts, setRelatedProducts] = useState(initialRelated || []);

  // "أجهزة مشابهة": same category, one list request after the product is known. Keyed on
  // primitives only (an object dependency here is how WEB-PERF-01's fetch loop happened).
  const productId = product?.id ?? null;
  const categoryKey = product?.category?.slug || product?.category_slug || product?.category_id || null;
  useEffect(() => {
    if (initialRelated !== null || !productId || !categoryKey || isDataSaver()) return undefined;
    const controller = new AbortController();
    productsApi
      .getProducts({ category: categoryKey, per_page: 9 }, { signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setRelatedProducts(list.filter((p) => p && p.id !== productId).slice(0, 8));
      })
      .catch(() => {
        // Optional section: on failure it simply does not appear.
      });
    return () => controller.abort();
  }, [productId, categoryKey, initialRelated]);

  // SEO: Product JSON-LD from real fields only.
  useEffect(() => {
    if (!product) return undefined;
    const img = product.primary_image || product.thumb_url || product.image_path;
    return setJsonLd('ld-product', productLd(product, img ? getProductImageUrl(img) : null));
  }, [product]);

  // Images
  const galleryImages = useMemo(() => {
    if (!product) return [];
    const imgs = product.images || [];
    if (imgs.length > 0) {
      return imgs.map((img) => ({
        url: getProductImageUrl(img.thumb_path || img.path || img.image_url || img),
        fullUrl: getProductImageUrl(img.path || img.image_url || img.thumb_path || img),
        alt: img.alt || product.name || 'صورة الجهاز',
      }));
    }
    const single = product.primary_image || product.thumb_url || product.image_path;
    if (single) {
      const url = getProductImageUrl(single);
      return [{
        url,
        fullUrl: url,
        alt: product.name || 'صورة الجهاز',
      }];
    }
    return [];
  }, [product]);

  const loadData = useCallback(() => {
    if (initialProduct !== null) return;
    // Read the cache at call time. Depending on `cached?.data?.product` made loadData change
    // after every swrCache.set (new object), re-running the effect: an endless 3-request loop.
    const hasCached = Boolean(cacheKey && swrCache.get(cacheKey)?.data?.product);
    if (!hasCached) {
      setLoading(true);
    }
    setError(null);
    setErrorStatus(null);
    const controller = new AbortController();

    Promise.all([
      productsApi.getProductDetail(slug, { signal: controller.signal }),
      shopApi.getShop({ signal: controller.signal }).catch(() => ({ data: null })),
      productsApi.getShippingZones({ signal: controller.signal }).catch(() => ({ data: [] })),
    ])
      .then(([prodRes, shopRes, zonesRes]) => {
        const freshProduct = prodRes?.data || null;
        const freshShop = shopRes?.data ? normalizeShopInfo(shopRes.data) : null;
        const freshZones = zonesRes?.data || [];
        setProduct(freshProduct);
        setShopInfo(freshShop);
        setShippingZones(freshZones);
        if (cacheKey) {
          swrCache.set(cacheKey, {
            product: freshProduct,
            shopInfo: freshShop,
            shippingZones: freshZones,
          });
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        const status = err?.status || err?.response?.status;
        setErrorStatus(status);
        if (!hasCached) {
          setError(err.message || 'تعذر تحميل بيانات الجهاز');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [slug, initialProduct, cacheKey]);

  useEffect(() => {
    const cleanup = loadData();
    return () => {
      cleanup?.();
    };
  }, [loadData]);

  if (loading) {
    return (
      <Page className={styles.loadingContainer}>
        <Skeleton height="250px" borderRadius="var(--radius-panel)" />
        <Skeleton height="24px" width="80%" borderRadius="var(--radius-control)" />
        <Skeleton height="24px" width="60%" borderRadius="var(--radius-control)" />
      </Page>
    );
  }

  // 1. Dedicated Product Not Found State (404 from API or product missing)
  if (errorStatus === 404 || (!product && !error)) {
    return (
      <Page className={styles.errorContainer}>
        <div className={styles.notFoundCard}>
          <Package className={styles.notFoundIcon} size={48} />
          <h1 className={styles.notFoundTitle}>المنتج غير متوفر</h1>
          <p className={styles.notFoundDesc}>
            لم نجد هذا الجهاز. ربما بيع أو أن الرابط غير صحيح.
          </p>
          <Button variant="primary" onClick={() => navigate('/products')}>
            تصفّح الأجهزة
          </Button>
        </div>
      </Page>
    );
  }

  // 2. Network / Server Error Retry State
  if (error || !product) {
    return (
      <Page className={styles.errorContainer}>
        <div className={styles.notFoundCard}>
          <AlertCircle className={styles.notFoundIcon} size={48} />
          <h1 className={styles.notFoundTitle}>تعذر الاتصال بالمتجر</h1>
          <p className={styles.notFoundDesc}>{error || 'حدث خطأ أثناء تحميل بيانات الجهاز'}</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <Button variant="primary" onClick={loadData}>
              إعادة المحاولة
            </Button>
            <Button variant="secondary" onClick={() => navigate('/products')}>
              تصفّح الأجهزة
            </Button>
          </div>
        </div>
      </Page>
    );
  }

  const isFav = isFavorite(product.id);
  const inComp = isInCompare(product.id);
  const isOutOfStock = product.stock_status === 'out_of_stock' || product.stock_quantity === 0;

  const scrollToSlide = (idx) => {
    setSelectedImageIndex(idx);
    if (slideRefs.current[idx]) {
      slideRefs.current[idx].scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  // Condition
  const conditionLabel = getConditionLabel(product.condition);

  // Specifications
  const specRows = buildSpecRows(product);
  const visibleSpecRows = specRows.filter((row) => row.value);

  // Stock and quantity limits
  const stockCount = typeof product.stock_quantity === 'number'
    ? product.stock_quantity
    : (isOutOfStock ? 0 : 10);
  const maxQuantity = Math.max(1, Math.min(10, stockCount > 0 ? stockCount : 1));

  // Factual shop and delivery info
  const shopAddress = shopInfo?.address || '—';
  const shopHours = shopInfo?.business_hours || '—';
  const zonesText =
    shippingZones.length > 0
      ? shippingZones.map((z) => z.zone_name || z.name).join('، ')
      : 'حسب مناطق التوصيل المتاحة عند إتمام الطلب';

  const isOrdersDisabled = shopInfo?.orders_enabled === false;

  const handleAddToCart = () => {
    if (isOutOfStock || isOrdersDisabled) return;
    addItem(product, quantity);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 700);
    success('أُضيف إلى السلة');
  };

  const handleOrderNow = () => {
    if (isOutOfStock || isOrdersDisabled) return;
    addItem(product, quantity);
    navigate('/checkout');
  };

  const handleToggleCompare = () => {
    if (inComp) {
      removeFromCompare(product.id);
      success('أُزيل من المقارنة');
    } else {
      addToCompare(product);
      success('أُضيف إلى المقارنة');
    }
  };

  const shareUrl = typeof window !== 'undefined' && product?.slug
    ? `${window.location.origin}/products/${encodeURIComponent(product.slug)}`
    : '';
  const whatsappShareUrl = buildWhatsAppShareLink(
    productShareText(product, shareUrl, product?.price_sdg ? formatSdg(product.price_sdg) : ''),
  );

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          url: window.location.href,
        });
      } catch {
        // User cancelled or unsupported
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        success('تم نسخ الرابط');
      } catch {
        toastError('تعذر نسخ الرابط');
      }
    }
  };

  return (
    <div className={styles.pageWrapper}>
      <AppBar
        tone="navy"
        overlap={56}
        title={product.name}
        titleAs="span"
        showBack={true}
        backTo="/products"
        showCart={true}
      />

      <Page className={styles.container}>
        {/* Image stage */}
        <div className={styles.imageStage}>
          <BrandRibbons variant="panel" />

          {/* Condition badge top inline-start 14px */}
          {conditionLabel && (
            <span className={styles.conditionBadge}>{conditionLabel}</span>
          )}

          {/* Favorite button top inline-end 12px */}
          <button
            type="button"
            className={`${styles.glassFavBtn} ${isFav ? styles.glassFavBtnActive : ''}`}
            onClick={() => toggleFavorite(product)}
            aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          >
            <Heart
              size={20}
              strokeWidth={1.75}
              fill={isFav ? 'var(--wex-danger, #ef4444)' : 'none'}
              stroke={isFav ? 'var(--wex-danger, #ef4444)' : 'currentColor'}
              aria-hidden="true"
            />
          </button>

          {/* Swipeable Gallery or Fallback */}
          {galleryImages.length > 0 && !imageError ? (
            <>
              <div
                className={styles.galleryScroll}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  const itemWidth = el.clientWidth || 1;
                  const idx = Math.round(Math.abs(el.scrollLeft) / itemWidth);
                  if (idx >= 0 && idx < galleryImages.length && idx !== selectedImageIndex) {
                    setSelectedImageIndex(idx);
                  }
                }}
              >
                {galleryImages.map((img, idx) => (
                  <div
                    key={idx}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    className={styles.gallerySlide}
                    onClick={() => setIsZoomOpen(true)}
                    role="button"
                    tabIndex={0}
                    aria-label={`تكبير الصورة ${idx + 1}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setIsZoomOpen(true);
                      }
                    }}
                  >
                    <img
                      src={img.fullUrl}
                      alt={img.alt}
                      className={styles.stageImage}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      fetchPriority={idx === 0 ? 'high' : 'auto'}
                      decoding="async"
                      width="400"
                      height="300"
                      onError={() => setImageError(true)}
                    />
                  </div>
                ))}
              </div>

              {galleryImages.length > 1 && (
                <div className={styles.dotsRow}>
                  {galleryImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.dot} ${selectedImageIndex === idx ? styles.dotActive : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        scrollToSlide(idx);
                      }}
                      aria-label={`الانتقال إلى الصورة ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className={styles.stagePlaceholder}>
              <ProductTypeSvg type={product.type || 'laptop'} />
            </div>
          )}

          {galleryImages.length > 0 && !imageError && (
            <button
              type="button"
              className={styles.zoomButton}
              onClick={() => setIsZoomOpen(true)}
              aria-label="تكبير الصورة"
            >
              <Maximize2 size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Gallery Thumbnails */}
        {galleryImages.length > 1 && (
          <div className={styles.thumbnailsRow} role="tablist" aria-label="صور المنتج">
            {galleryImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={selectedImageIndex === idx}
                className={`${styles.thumbBtn} ${selectedImageIndex === idx ? styles.thumbBtnActive : ''}`}
                onClick={() => scrollToSlide(idx)}
                aria-label={`عرض الصورة ${idx + 1}`}
              >
                <img
                  src={img.url}
                  alt=""
                  width="56"
                  height="56"
                  loading="lazy"
                  decoding="async"
                  className={styles.thumbImage}
                />
              </button>
            ))}
          </div>
        )}

        {/* Title Block */}
        <div className={styles.titleBlock}>
          <h1 className={styles.title} dir="auto">{product.name}</h1>

          <div className={styles.priceRow}>
            <Price value={product.price_sdg} size="xl" tone="navy" />
            {Number(product.compare_at_sdg) > Number(product.price_sdg) ? (
              <>
                <Price value={product.compare_at_sdg} size="sm" tone="inherit" strike />
                <span className={styles.dealTag}>وفّر {Math.round(Number(product.compare_at_sdg) - Number(product.price_sdg)).toLocaleString('en-US')} ج.س</span>
              </>
            ) : null}
            {stockCount > 0 && stockCount <= 3 && !isOutOfStock && (
              <span className={styles.lowStockBadge}>متبقي {stockCount} فقط</span>
            )}
          </div>

          <NoticeLine variant="secondary" className={styles.priceNoticeBox}>
            السعر قابل للتغيير حتى تأكيد الطلب.
          </NoticeLine>
        </div>

        {/* Compare / Share Buttons */}
        <div className={styles.compareShareGrid}>
          <button
            type="button"
            className={`${styles.gridActionBtn} ${inComp ? styles.gridActionBtnActive : ''}`}
            onClick={handleToggleCompare}
          >
            <GitCompare size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>مقارنة</span>
          </button>
          <button
            type="button"
            className={styles.gridActionBtn}
            onClick={handleShare}
          >
            <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>مشاركة</span>
          </button>
          {whatsappShareUrl && (
            <a
              className={styles.gridActionBtn}
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="أرسل هذا الجهاز عبر واتساب"
            >
              <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>واتساب</span>
            </a>
          )}
        </div>

        {/* Tabs */}
        <Tabs
          tabs={[
            { id: 'specs', label: 'المواصفات' },
            { id: 'delivery', label: 'الاستلام والتوصيل' },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
          ariaLabel="تفاصيل الجهاز"
          className={styles.tabsContainer}
        />

        {/* Specs or Delivery Card */}
        {activeTab === 'specs' ? (
          <div role="tabpanel" id="tabpanel-specs" aria-labelledby="tab-specs" className={styles.specsCard}>
            {visibleSpecRows.length === 0 && (
              <p className={styles.specsEmpty}>لم تُضف مواصفات لهذا المنتج بعد. للاستفسار عن التفاصيل تواصل مع المحل.</p>
            )}
            {visibleSpecRows
              .map((row, idx) => (
                <div key={idx} className={styles.specRow}>
                  <div className={styles.specIconBox}>
                    <svg
                      viewBox="0 0 24 24"
                      width="22"
                      height="22"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d={getSpecPath(row.label, row.key)} />
                    </svg>
                  </div>
                  <span className={styles.specLabel}>{row.label}</span>
                  <SpecValue value={row.value} className={styles.specValue} />
                </div>
              ))}
          </div>
        ) : (
          <div role="tabpanel" id="tabpanel-delivery" aria-labelledby="tab-delivery" className={styles.deliveryCard}>
            <div className={styles.deliverySection}>
              <div className={styles.deliveryHeading}>
                <MapPin size={18} strokeWidth={1.75} className={styles.deliveryIcon} aria-hidden="true" />
                <strong>الاستلام من المحل</strong>
              </div>
              <p className={styles.deliveryText}>
                الاستلام من {shopAddress}. ساعات العمل: {shopHours}.
              </p>
            </div>

            <div className={styles.deliverySection}>
              <div className={styles.deliveryHeading}>
                <Truck size={18} strokeWidth={1.75} className={styles.deliveryIcon} aria-hidden="true" />
                <strong>التوصيل</strong>
              </div>
              <p className={styles.deliveryText}>
                التوصيل متاح إلى {zonesText}. تُحتسب الرسوم حسب المنطقة.
              </p>
            </div>
          </div>
        )}

        {/* Compatible accessories linked by the admin (dropped in the app-shell redesign) */}
        {Array.isArray(product.accessories) && product.accessories.length > 0 && (
          <section className={styles.relatedSection} aria-labelledby="pdp-accessories-title">
            <h2 id="pdp-accessories-title" className={styles.relatedTitle}>ملحقات متوافقة</h2>
            <div className={styles.relatedRow}>
              {product.accessories.map((acc, idx) => (
                <div key={acc.id} className={styles.relatedCard}>
                  <ProductCard product={acc} index={idx} />
                </div>
              ))}
            </div>
          </section>
        )}

        {relatedProducts.length > 0 && (
          <section className={styles.relatedSection} aria-labelledby="pdp-related-title">
            <h2 id="pdp-related-title" className={styles.relatedTitle}>أجهزة مشابهة</h2>
            <div className={styles.relatedRow}>
              {relatedProducts.map((rel, idx) => (
                <div key={rel.id} className={styles.relatedCard}>
                  <ProductCard product={rel} index={idx} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Purchase Bar (Fixed) */}
        <StickyBar className={styles.purchaseBar} innerClassName={styles.purchaseBarInner}>
          <div className={styles.purchasePriceCol}>
            <span className={styles.purchasePriceLabel}>السعر</span>
            <Price value={product.price_sdg} size="title" />
          </div>

          <div className={styles.stepperBox}>
            <button
              type="button"
              className={styles.stepperMinus}
              disabled={quantity <= 1 || isOutOfStock}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="تقليل"
            >
              <Minus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className={styles.stepperNum}>{quantity}</span>
            <button
              type="button"
              className={styles.stepperPlus}
              disabled={quantity >= maxQuantity || isOutOfStock}
              onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
              aria-label="زيادة"
            >
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.purchaseButtonsRow}>
            <button
              type="button"
              className={`${styles.cartIconButton} ${isAdded ? styles.cartIconButtonAdded : ''}`}
              disabled={isOutOfStock || isOrdersDisabled}
              onClick={handleAddToCart}
              aria-label="أضف إلى السلة"
              title="أضف إلى السلة"
            >
              {isAdded ? (
                <Check size={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ShoppingCart size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className={styles.srOnly}>أضف إلى السلة</span>
            </button>

            <button
              type="button"
              className={isOutOfStock || isOrdersDisabled ? styles.orderBtnUnavailable : styles.orderBtnPrimary}
              disabled={isOutOfStock || isOrdersDisabled}
              onClick={handleOrderNow}
            >
              {isOutOfStock
                ? 'غير متوفر حاليًا'
                : isOrdersDisabled
                ? 'الطلب متوقف'
                : 'اطلب الآن'}
            </button>
          </div>
        </StickyBar>

        {/* Fullscreen Lightbox */}
        <Lightbox
          isOpen={isZoomOpen && galleryImages.length > 0}
          images={galleryImages.map((g) => ({ url: g.fullUrl, alt: g.alt }))}
          initialIndex={selectedImageIndex}
          onClose={() => setIsZoomOpen(false)}
        />
      </Page>
    </div>
  );
}
