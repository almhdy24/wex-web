import { useState, useEffect, useRef } from 'react';
import { useNetRetry } from '../../net/NetProvider.jsx';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Laptop,
  Smartphone,
  Headphones,
  MapPin,
  MessageCircle,
  ArrowLeft,
  Heart,
  ShoppingCart,
} from 'lucide-react';
import { productsApi } from '../../api/products';
import { shopApi } from '../../api/shop';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useFavorites } from '../../context/FavoritesContext';
import ProductCard from '../../components/products/ProductCard';
import { ProductCardSkeleton } from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import BrandRibbons from '../../components/common/BrandRibbons';
import TrustPoints from '../../components/common/TrustPoints';
import { PromoCarousel, PromoStrip } from '../../components/promo/PromoCarousel';
import Reveal from '../../motion/Reveal';
import Stagger from '../../motion/Stagger';
import { formatPriceUpdateCaption } from '../../utils/formatters';
import { getRecentlyViewed } from '../../utils/localList';
import { swrCache } from '../../utils/swrCache';

/** The last home data, shown first on the next visit while the page refreshes it (Round C.7). */
const HOME_KEY = 'home_v1';
import { t as copy } from '../../utils/strings';
import { normalizeShopInfo, buildWhatsAppLink } from '../../utils/shopSettings';
import styles from './HomePage.module.css';


// Home section (admin) -> product list query. Sources: newest | type | category | featured.
function homeSectionQuery(sec) {
  const value = (sec?.source_value || '').trim();
  switch (sec?.source) {
    case 'type':
      return value ? { type: value } : { sort: 'newest' };
    case 'category':
      return value ? { category: value } : { sort: 'newest' };
    case 'featured':
      return { featured: 1 };
    default:
      return { sort: 'newest' };
  }
}

const CATEGORY_TILES = [
  { type: 'laptop', label: 'الحواسيب', Icon: Laptop },
  { type: 'phone', label: 'الهواتف', Icon: Smartphone },
  { type: 'accessory', label: 'الملحقات', Icon: Headphones },
];

export default function HomePage({
  initialLoading = true,
  initialShopInfo = null,
  initialProducts = [],
} = {}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { totalItems } = useCart();
  const { favoriteCount } = useFavorites();

  // a saved copy renders at once (no skeleton); the effect below refreshes it in the background
  const [saved] = useState(() => (initialProducts.length || !initialLoading ? null : swrCache.get(HOME_KEY)?.data || null));
  const [shopInfo, setShopInfo] = useState(() => (initialShopInfo ? normalizeShopInfo(initialShopInfo) : saved?.shopInfo || null));
  const [products, setProducts] = useState(() => saved?.products || initialProducts);
  const [brands, setBrands] = useState(() => saved?.brands || []);
  const [loading, setLoading] = useState(saved ? false : initialLoading);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [homeSections, setHomeSections] = useState(() => saved?.homeSections || []);
  // Categories that really have products (a tile for an empty category is a dead end).
  const [liveTypes, setLiveTypes] = useState(() => saved?.liveTypes || CATEGORY_TILES.map((c) => c.type).filter((tp) => initialProducts.some((p) => p?.type === tp)));
  const [recent] = useState(() => getRecentlyViewed().slice(0, 8));
  const [attempt, setAttempt] = useState(0);
  const needsLoad = useRef(false);
  needsLoad.current = loading || Boolean(error) || products.length === 0;
  // The network line's retry re-runs the home fetch when the page is still loading, failed or came back empty.
  useNetRetry(() => { if (needsLoad.current) setAttempt((n) => n + 1); });

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      // with a copy on screen the refresh is silent: no skeleton, and a failure keeps the copy
      const quiet = needsLoad.current === false;
      try {
        if (!quiet) setLoading(true);
        setError(null);
        const [shopRes, prodsRes, brandsRes, sectionsRes] = await Promise.all([
          shopApi.getShop().catch(() => null),
          productsApi.getProducts({ per_page: 24 }),
          productsApi.getBrands().catch(() => ({ data: [] })),
          productsApi.getHomeSections().catch(() => ({ data: [] })),
        ]);
        if (!isMounted) return;
        const newest = Array.isArray(prodsRes?.data) ? prodsRes.data : [];
        const counts = shopRes?.data?.type_counts;
        const types = CATEGORY_TILES.map((tile) => tile.type);
        const liveTypes = types.filter((type) =>
          Number.isInteger(counts?.[type]) ? counts[type] > 0 : newest.some((item) => item.type === type)
        );
        // Older shop snapshots may lack totals. Only probe types missing from a partial page.
        if (shopRes?.data && !counts && prodsRes?.meta?.total > newest.length) {
          for (const type of types) {
            if (!isMounted) return;
            if (liveTypes.includes(type)) continue;
            const probe = await productsApi.getProducts({ type, per_page: 1 }).catch(() => null);
            if (probe?.data?.length) liveTypes.push(type);
          }
        }
        if (!isMounted) return;
        const activeSections = (Array.isArray(sectionsRes?.data) ? sectionsRes.data : [])
          .filter((sec) => sec && sec.is_active !== false && sec.is_active !== 0)
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
        // Several admin sections can share a source. Fetch it once at the largest requested size.
        const sections = activeSections.map((sec) => ({ ...sec, query: homeSectionQuery(sec) }));
        const sources = new Map();
        for (const { query, limit } of sections) {
          const key = JSON.stringify(query);
          const size = Math.max(sources.get(key)?.size || 0, limit || 8);
          sources.set(key, { query, size });
        }
        const pending = [...sources.values()];
        async function loadSections() {
          while (isMounted && pending.length) {
            const source = pending.shift();
            if (source.query.sort === 'newest' && source.size <= 24) {
              source.items = newest;
            } else {
              const res = await productsApi.getProducts({ ...source.query, per_page: source.size }).catch(() => null);
              source.items = Array.isArray(res?.data) ? res.data : [];
            }
          }
        }
        await Promise.all([loadSections(), loadSections()]);
        if (!isMounted) return;
        const sectionsWithProducts = sections.map((sec) => ({
          ...sec,
          products: sources.get(JSON.stringify(sec.query)).items.slice(0, sec.limit || 8),
        }));
        if (isMounted) {
          const fresh = {
            shopInfo: shopRes?.data ? normalizeShopInfo(shopRes.data) : null,
            products: newest,
            brands: Array.isArray(brandsRes?.data) ? brandsRes.data : [],
            liveTypes,
            homeSections: sectionsWithProducts.filter((sec) => sec.products.length > 0),
          };
          setShopInfo(fresh.shopInfo);
          setProducts(fresh.products);
          setBrands(fresh.brands);
          setLiveTypes(fresh.liveTypes);
          setHomeSections(fresh.homeSections);
          if (fresh.products.length) swrCache.set(HOME_KEY, fresh);
        }
      } catch (err) {
        if (isMounted && !quiet) setError(err.message || 'تعذر تحميل بيانات المتجر');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [attempt]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };



  if (loading) {
    return (
      <Page className={styles.container}>
        <div className={styles.loadingSkeleton}>
          <div className={styles.heroSkeleton} />
          <div className={styles.grid}>
            {[1, 2, 3, 4].map((n) => (
              <ProductCardSkeleton key={n} />
            ))}
          </div>
        </div>
      </Page>
    );
  }

  if (error) {
    return (
      <Page className={styles.container}>
        <ErrorState
          title="تعذّر تحميل الصفحة"
          message={error}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </Page>
    );
  }

  const distinctProducts = Array.from(
    new Map((products || []).map((p) => [p.id, p])).values()
  );
  const newArrivals = distinctProducts.slice(0, 6);
  const featuredList = distinctProducts.filter((p) => p.is_featured);
  const featuredProducts = (featuredList.length > 0 ? featuredList : distinctProducts).slice(0, 6);

  const whatsappUrl = buildWhatsAppLink(shopInfo?.whatsapp, 'مرحباً، أود الاستفسار عن متجر ويكس تكنولوجي');
  const requestUrl = buildWhatsAppLink(shopInfo?.whatsapp, 'السلام عليكم، أبحث عن جهاز بهذه المواصفات والميزانية:');

  return (
    <div className={styles.pageWrapper}>
      {/* 1. Hero block (navy) containing: logo chip + cart/fav buttons, greeting, title, subtitle, CTA, dots */}
      <section className={styles.heroBlock} aria-label="العروض الرئيسية">
        {/* Top row: Logo Chip on start side, glass Cart / Fav buttons on end side */}
        <div className={styles.heroTopRow}>
          <Link to="/" className={styles.logoChip} aria-label="ويكس تكنولوجي">
            <img
              src="/assets/logo.png"
              alt="ويكس تكنولوجي"
              className={styles.logoImg}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </Link>

          <div className={styles.heroActions}>
            <Link
              to="/favorites"
              className={styles.heroActionBtn}
              aria-label="المفضلة"
            >
              <Heart size={22} strokeWidth={1.75} />
              {favoriteCount > 0 && (
                <span className={styles.actionBadge}>
                  {favoriteCount > 99 ? '99+' : favoriteCount}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              className={styles.heroActionBtn}
              aria-label="السلة"
            >
              <ShoppingCart size={22} strokeWidth={1.75} />
              {totalItems > 0 && (
                <span className={styles.actionBadge}>
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Greeting: Never show admin/staff names to storefront */}
        <p className={styles.greeting}>
          {(user && user.role !== 'admin' && user.role !== 'staff' && user.role !== 'super_admin' && user.name)
            ? `مرحبًا، ${user.name.trim().split(/\s+/)[0]}`
            : 'مرحبًا بك'}
        </p>

      </section>

      <Page padded={false} className={styles.container}>
        {/* 2. Search field (overlapping the hero) */}
      <form onSubmit={handleSearchSubmit} className={styles.searchForm}>
        <div className={styles.searchContainer}>
          <Search size={22} strokeWidth={2} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy('home.search.hint')}
            className={styles.searchInput}
            aria-label={copy('home.search.hint')}
          />
        </div>
      </form>

      <div className={styles.promoSlot}>
        <PromoStrip whatsapp={shopInfo?.whatsapp} />
        <PromoCarousel placement="home_hero" whatsapp={shopInfo?.whatsapp} />
      </div>

      <div className={styles.trustSlot}><TrustPoints /></div>

      {/* 3. last price update (orders-disabled notice is the layout's AppBanner) */}
      <Reveal>
        <div className={styles.priceUpdateLine}>
          <span className={styles.priceDot} aria-hidden="true" />
          <span className={styles.priceUpdateCaption}>
            آخر تحديث للأسعار: {formatPriceUpdateCaption(shopInfo?.prices_updated_at)}
          </span>
        </div>
      </Reveal>

      {/* 4. Categories: only those that have products */}
      {CATEGORY_TILES.some((c) => liveTypes.includes(c.type)) && (
        <Reveal>
          <section aria-label={copy('home.sections.categories')}>
            <div className={styles.featuredHeader}>
              <h2 className={styles.featuredTitle}>{copy('home.sections.categories')}</h2>
            </div>
            <div className={styles.categoryTiles}>
              {CATEGORY_TILES.filter((c) => liveTypes.includes(c.type)).map(({ type, label, Icon }) => (
                <Link key={type} to={`/products?type=${type}`} className={styles.categoryTile}>
                  <div className={styles.categoryIconWell}>
                    <Icon size={28} strokeWidth={1.75} />
                  </div>
                  <span className={styles.categoryLabel}>{label}</span>
                </Link>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* 5. Admin home sections (order, titles, sources from /admin/home-sections); the
          built-in rows only when none are configured. */}
      {homeSections.length > 0 ? (
        homeSections.map((sec) => (
          <section key={sec.id || sec.key} className={styles.featuredSection} aria-label={sec.title} data-home-section="products">
            <Reveal>
              <div className={styles.featuredHeader}>
                <h2 className={styles.featuredTitle}>{sec.title}</h2>
                <Link to={`/products?${new URLSearchParams(sec.query).toString()}`} className={styles.featuredLink}>
                  <span>{copy('common.viewAll')}</span>
                  <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
            <Stagger className={styles.featuredGrid}>
              {sec.products.map((product, idx) => (
                <ProductCard key={product.id} product={product} index={idx} />
              ))}
            </Stagger>
          </section>
        ))
      ) : (
        <>
      {/* 5a. latest arrivals, horizontal product row */}
      {newArrivals.length > 0 && (
        <section className={styles.featuredSection} aria-label={copy('home.sections.latest')} data-home-section="products">
          <Reveal>
            <div className={styles.featuredHeader}>
              <h2 className={styles.featuredTitle}>{copy('home.sections.latest')}</h2>
              <Link to="/products?sort=newest" className={styles.featuredLink}>
                <span>{copy('common.viewAll')}</span>
                <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
          <div className={styles.horizontalRow}>
            {newArrivals.map((product, idx) => (
              <div key={product.id} className={styles.horizontalCard}>
                <ProductCard product={product} index={idx} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5b. "مختارات المتجر" grid */}
      {featuredProducts.length > 0 && (
        <section className={styles.featuredSection} aria-label="مختارات المتجر" data-home-section="products">
          <Reveal>
            <div className={styles.featuredHeader}>
              <h2 className={styles.featuredTitle}>مختارات المتجر</h2>
              <Link to="/products" className={styles.featuredLink}>
                <span>{copy('common.viewAll')}</span>
                <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
          <Stagger className={styles.featuredGrid}>
            {featuredProducts.map((product, idx) => (
              <ProductCard key={product.id} product={product} index={idx} />
            ))}
          </Stagger>
        </section>
      )}

        </>
      )}

      {/* 5b2. Recently viewed: only when there is at least one */}
      {recent.length >= 1 && (
        <section className={styles.featuredSection} aria-label={copy('home.sections.recent')} data-home-section="recent">
          <div className={styles.featuredHeader}>
            <h2 className={styles.featuredTitle}>{copy('home.sections.recent')}</h2>
          </div>
          <div className={styles.horizontalRow}>
            {recent.map((product, idx) => (
              <div key={product.id} className={styles.horizontalCard}>
                <ProductCard product={product} index={idx} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5c. Brands row */}
      {brands.length > 0 && (
        <section className={styles.brandsSection} aria-label="الماركات">
          <div className={styles.featuredHeader}>
            <h2 className={styles.featuredTitle}>الماركات</h2>
          </div>
          <div className={styles.brandsRow}>
            {brands.map((b) => (
              <Link key={b.id} to={`/products?brand=${b.slug || b.id}`} className={styles.brandChip}>
                {b.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. "طريقة الطلب" navy panel (3 concise steps) */}
      <Reveal>
        <section id="how-to-order" className={styles.howToOrderPanel} aria-label={copy('product.section.howto')}>
          <BrandRibbons variant="panel" />
          <div className={styles.howToOrderContent}>
            <h2 className={styles.howToOrderTitle}>{copy('product.section.howto')}</h2>
            <div className={styles.howToOrderSteps}>
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className={styles.howToOrderStep}>
                  <div className={styles.stepIndicatorCol}>
                    <span className={styles.stepNumCircle}>{n}</span>
                    {n < 4 && <span className={styles.stepConnector} />}
                  </div>
                  <p className={styles.stepText}>{copy(`product.howto.${n}`)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {/* 7. Store info card */}
      <Reveal>
        <section className={styles.storeInfoCard} aria-label="معلومات المتجر">
          <div className={styles.storeTopBand}>
            <BrandRibbons variant="header" />
            <div className={styles.storeTopBandContent}>
              <h2 className={styles.storeName}>{shopInfo?.name || 'ويكس تكنولوجي'}</h2>
              <p className={styles.storeTagline}>نخدمك في المحل خلال ساعات العمل.</p>
            </div>
          </div>

          <div className={styles.storeBody}>
            <p className={styles.storeAddress}>
              {shopInfo?.address || '—'}
            </p>
            <div className={styles.storeHours}>
              {/* Admin "working hours" text only (a hard-coded 'الجمعة: مغلق' line contradicted it). */}
              <p>{shopInfo?.workingHours || '—'}</p>
            </div>

            <div className={styles.storeButtons}>
              {shopInfo?.mapLink && <a
                href={shopInfo.mapLink}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.storeBtnPrimary}
              >
                <MapPin size={18} strokeWidth={2} aria-hidden="true" />
                <span>الموقع على الخريطة</span>
              </a>}

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.storeBtnOutline}
                >
                  <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
                  <span>تواصل عبر واتساب</span>
                </a>
              )}
            </div>
          </div>
        </section>
      </Reveal>

      {/* 8. Request a device: always the last block of the page */}
      {requestUrl && (
        <Reveal>
          <section className={styles.requestCard} aria-label={copy('home.request.title')}>
            <h2 className={styles.requestTitle}>{copy('home.request.title')}</h2>
            <p className={styles.requestBody}>{copy('home.request.body')}</p>
            <a href={requestUrl} target="_blank" rel="noopener noreferrer" className={styles.storeBtnOutline}>
              <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
              <span>{copy('home.request.cta')}</span>
            </a>
          </section>
        </Reveal>
      )}
    </Page>
    </div>
  );
}
