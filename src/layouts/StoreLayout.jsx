import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import BottomTabBar from '../components/common/BottomTabBar';
import NetLine from '../net/NetLine.jsx';
import { useViewSaved } from '../net/NetProvider.jsx';
import ScrollToTop from '../components/common/ScrollToTop';

// Round C.7 perf: widgets that are not needed to show the page load after it (own chunks, no fallback UI).
// shown only when the shop has an announcement or paused orders
const AnnouncementBanner = lazy(() => import('../components/store/AnnouncementBanner'));
const OrdersDisabledBanner = lazy(() => import('../components/store/OrdersDisabledBanner'));
// desktop-only chrome: phones never download it
const DesktopHeader = lazy(() => import('../components/desktop/DesktopHeader'));
const StoreFooter = lazy(() => import('../components/store/StoreFooter'));
const PwaPrompt = lazy(() => import('../components/common/PwaPrompt'));
const CartDrawer = lazy(() => import('../components/desktop/CartDrawer'));
const PendingOrderBanner = lazy(() => import('../components/common/PendingOrderBanner'));
const CompareTray = lazy(() => import('../components/compare/CompareTray'));
const AnnouncementToast = lazy(() => import('../components/store/AnnouncementToast'));
const RecentPurchasesToast = lazy(() => import('../components/store/RecentPurchasesToast'));
const Later = ({ children }) => <Suspense fallback={null}>{children}</Suspense>;
import { normalizeShopInfo } from '../utils/shopSettings';
import { organizationLd, setJsonLd } from '../utils/seo';
import { ordersApi } from '../api/orders';
import { productsApi } from '../api/products';
import { api } from '../api/client';
import { notificationsApi } from '../api/notifications';
import { useAuth } from '../context/AuthContext';
import { useViewport } from '../hooks/useViewport';
import { ar } from '../content/ar';
import styles from './StoreLayout.module.css';

export default function StoreLayout() {
  const viewSaved = useViewSaved();
  const location = useLocation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { isDesktop } = useViewport();

  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [shopInfo, setShopInfo] = useState(null);
  const [storeAnnouncements, setAnnouncements] = useState([]);
  const announcements = ['/cart', '/checkout'].includes(location.pathname)
    ? storeAnnouncements.filter((a) => a.kind === 'critical' || a.kind === 'warning')
    : storeAnnouncements;
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  // the drawer's code loads the first time it is opened, then it stays mounted (open/close animation intact)
  const [drawerUsed, setDrawerUsed] = useState(false);
  useEffect(() => { if (isCartDrawerOpen) setDrawerUsed(true); }, [isCartDrawerOpen]);
  const [, setCustomTitle] = useState(null);
  const viewportRef = useRef(null);
  const scrollPositions = useRef({});
  const prevPathRef = useRef(location.pathname);
  const [navDirection, setNavDirection] = useState('forward');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Detect virtual on-screen keyboard via visualViewport (mobile/tablet only)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const handleResize = () => {
      const isShrunk = window.visualViewport.height < window.innerHeight * 0.78;
      setIsKeyboardOpen(isShrunk);
    };
    window.visualViewport.addEventListener('resize', handleResize);
    return () => window.visualViewport.removeEventListener('resize', handleResize);
  }, []);

  // Track navigation depth to determine RTL slide direction
  useEffect(() => {
    const current = location.pathname;
    const previous = prevPathRef.current;

    if (current !== previous) {
      const depthOf = (p) => (p === '/' ? 0 : p.split('/').filter(Boolean).length);
      const isDeeper = depthOf(current) >= depthOf(previous);
      setNavDirection(isDeeper ? 'forward' : 'backward');
      prevPathRef.current = current;
    }
    setCustomTitle(null);
  }, [location.pathname]);

  // Route title mapping for AppBar
  const getRouteInfo = (pathname) => {
    if (pathname === '/') return { isHome: true, title: ar.common.appName, titleText: 'الرئيسية' };
    if (pathname === '/products' || pathname === '/catalog') return { title: ar.catalog.title, titleText: 'المتجر', showBack: true, backTo: '/' };
    if (pathname.startsWith('/products/')) return { title: ar.product.specifications, titleText: 'تفاصيل الجهاز', showBack: true, backTo: '/products' };
    if (pathname === '/cart') return { title: ar.cart.title, titleText: 'السلة', showBack: true, backTo: '/products' };
    if (pathname === '/checkout') return { title: ar.checkout.title, titleText: 'إتمام الطلب', showBack: true, backTo: '/cart' };
    if (pathname === '/orders') return { title: ar.ordersList.title, titleText: 'طلباتي', showBack: false };
    if (pathname.startsWith('/orders/')) return { title: ar.orderDetail.priceLockedNotice, titleText: 'تفاصيل الطلب', showBack: true, backTo: '/orders' };
    if (pathname === '/compare') return { title: ar.compare?.title || 'مقارنة الأجهزة', titleText: 'مقارنة الأجهزة', showBack: true, backTo: '/products' };
    if (pathname === '/favorites' || pathname === '/wishlist') return { title: ar.wishlist?.title || 'المفضلة', titleText: ar.wishlist?.title || 'المفضلة', showBack: true, backTo: '/' };
    if (pathname === '/notifications') return { title: ar.notifications.title, titleText: 'الإشعارات', showBack: true, backTo: '/' };
    if (pathname === '/account') return { title: ar.account.title, titleText: 'حسابي', showBack: false };
    if (pathname === '/faq') return { title: ar.desktop.footer.faq, titleText: 'الأسئلة الشائعة', showBack: true, backTo: '/' };
    if (pathname === '/login') return { title: ar.auth.loginTitle, titleText: 'تسجيل الدخول', showBack: true, backTo: '/' };
    if (pathname === '/auth/verify') return { title: ar.auth.verifyTitle, titleText: 'رمز التحقق', showBack: true, backTo: '/login' };
    return { title: ar.common.appName, titleText: 'المتجر', showBack: true, backTo: '/' };
  };

  const routeInfo = getRouteInfo(location.pathname);

  const pageName = routeInfo.titleText || routeInfo.title || 'المتجر';
  useEffect(() => {
    const path = location.pathname;
    const catalog = path === '/products' || path === '/catalog';
    const detail = /^\/products\/[^/]+\/?$/.test(path);
    if (!detail || !document.getElementById('ld-product')) {
      document.title = catalog ? 'أسعار اللابتوبات والهواتف في السودان | ويكس تكنولوجي' : `ويكس تكنولوجي | ${pageName}`;
    }
    const existing = document.querySelector('link[rel="canonical"]');
    if (catalog || detail || path === '/') {
      const link = existing || document.createElement('link');
      link.rel = 'canonical';
      link.href = new URL(catalog ? '/products' : path, window.location.origin).href;
      if (!existing) document.head.appendChild(link);
      return () => link.remove();
    }
    return undefined;
  }, [location.pathname, pageName]);

  // Hide bottom tab bar on screens where sticky bottom action takes over
  const hideBottomNav =
    (location.pathname.startsWith('/products/') && location.pathname !== '/products') ||
    location.pathname === '/cart' ||
    location.pathname.startsWith('/checkout') ||
    (location.pathname.startsWith('/orders/') && location.pathname !== '/orders');

  // Load count of pending/active orders
  useEffect(() => {
    // isAuthenticated comes from the cached profile at once; until the session bootstrap has
    // a token these calls went out unauthenticated (401, refresh, retry) on every page load.
    if (authLoading) return;
    if (!isAuthenticated) {
      setActiveOrderCount(0);
      setUnreadCount(0);
      return;
    }

    let isMounted = true;
    ordersApi.getOrders({ status: 'pending_payment' })
      .then((res) => {
        if (isMounted) {
          const list = res?.data || [];
          setActiveOrderCount(list.length);
        }
      })
      .catch(() => {});

    notificationsApi.getUnreadCount()
      .then((res) => {
        if (isMounted) {
          setUnreadCount(res?.data?.unread_count || 0);
        }
      })
      .catch(() => {});

    return () => { isMounted = false; };
  }, [isAuthenticated, authLoading, location.pathname]);

  // Load shop public settings and active announcements
  useEffect(() => {
    let isMounted = true;
    productsApi.getShopInfo()
      .then((res) => {
        if (isMounted && res?.data) {
          setShopInfo(normalizeShopInfo(res.data));
        }
      })
      .catch(() => {});

    api.get('/announcements')
      .then((res) => {
        if (isMounted && Array.isArray(res?.data)) {
          setAnnouncements(res.data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => setJsonLd('ld-store', organizationLd(shopInfo)), [shopInfo]);


  // Scroll Restoration / Keep-Alive Scroll Position
  useEffect(() => {
    if (isDesktop) {
      window.scrollTo(0, 0);
      return;
    }

    const viewport = viewportRef.current;
    if (!viewport) return;

    const prevPath = location.pathname;
    const handleScroll = () => {
      scrollPositions.current[prevPath] = viewport.scrollTop;
    };

    viewport.addEventListener('scroll', handleScroll, { passive: true });
    const savedPos = scrollPositions.current[location.pathname] || 0;
    viewport.scrollTop = savedPos;

    return () => {
      viewport.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname, isDesktop]);

  // DESKTOP LAYOUT (>= 1024px)
  if (isDesktop) {
    return (
      <div className={styles.desktopShell}>
        <a href="#main-content" className={styles.skipLink}>انتقل إلى المحتوى الرئيسي</a>

        <Suspense fallback={<div className={styles.desktopHeaderSlot} />}><DesktopHeader onOpenCart={() => setIsCartDrawerOpen(true)} shopInfo={shopInfo} /></Suspense>
        <NetLine layout="store" onViewSaved={viewSaved} />
        {shopInfo && shopInfo.orders_enabled === false && (
          <div style={{ maxWidth: '1200px', marginInline: 'auto', paddingInline: 'var(--space-4)', width: '100%' }}>
            <Later><OrdersDisabledBanner message={shopInfo.orders_disabled_message} /></Later>
          </div>
        )}
        <div style={{ maxWidth: '1200px', marginInline: 'auto', paddingInline: 'var(--space-4)', width: '100%' }}>
          {announcements.length > 0 && <Later><AnnouncementBanner announcements={announcements} /></Later>}
        </div>
        <Later><PendingOrderBanner /></Later>

        <main id="main-content" className={styles.desktopMain} tabIndex={-1}>
          <Outlet context={{ shopInfo }} />
        </main>

        <Later><StoreFooter shopInfo={shopInfo} /></Later>

        {drawerUsed && <Later><CartDrawer
          isOpen={isCartDrawerOpen}
          onClose={() => setIsCartDrawerOpen(false)}
          shopInfo={shopInfo}
        /></Later>}

        <Later><AnnouncementToast announcements={announcements} /></Later>
        <Later><RecentPurchasesToast
          tickerEnabled={shopInfo?.ticker_enabled !== false}
          isCartDrawerOpen={isCartDrawerOpen}
        /></Later>
        <Later><CompareTray /></Later>

        <ScrollToTop />
        <Later><PwaPrompt /></Later>
      </div>
    );
  }

  // PHONE & TABLET APP SHELL (< 1024px)
  const bottomOffset = isKeyboardOpen
    ? '0px'
    : (hideBottomNav
      ? 'calc(76px + env(safe-area-inset-bottom, 0px))'
      : 'var(--tabbar-clearance-v2)');

  return (
    <div className={styles.desktopViewport}>
      <a href="#main-content" className={styles.skipLink}>انتقل إلى المحتوى الرئيسي</a>

      <div className={styles.appShell} style={{ '--bottom-offset': bottomOffset }}>
        <NetLine layout="store" onViewSaved={viewSaved} />
        {shopInfo && shopInfo.orders_enabled === false && (
          <div style={{ paddingInline: 'var(--space-4)' }}>
            <Later><OrdersDisabledBanner message={shopInfo.orders_disabled_message} /></Later>
          </div>
        )}
        <div style={{ paddingInline: 'var(--space-4)' }}>
          {announcements.length > 0 && <Later><AnnouncementBanner announcements={announcements} /></Later>}
        </div>
        <Later><PendingOrderBanner /></Later>

        <main
          id="main-content"
          ref={viewportRef}
          className={styles.screensViewport}
          tabIndex={-1}
        >
          <div
            key={location.pathname}
            className={
              navDirection === 'forward'
                ? styles.screenContentForward
                : styles.screenContentBackward
            }
          >
            <Outlet context={{ setCustomTitle, shopInfo }} />
          </div>
        </main>

        {!hideBottomNav && !isKeyboardOpen && (
          <BottomTabBar activeOrderCount={activeOrderCount} unreadCount={unreadCount} />
        )}

        <Later><CompareTray /></Later>
        <Later><AnnouncementToast announcements={announcements} /></Later>
        <Later><RecentPurchasesToast
          tickerEnabled={shopInfo?.ticker_enabled !== false}
          isCartDrawerOpen={isCartDrawerOpen}
        /></Later>

        {drawerUsed && <Later><CartDrawer
          isOpen={isCartDrawerOpen}
          onClose={() => setIsCartDrawerOpen(false)}
        /></Later>}

        <Later><PwaPrompt /></Later>
      </div>
    </div>
  );
}
