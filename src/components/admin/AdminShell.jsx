import NetLine from '../../net/NetLine.jsx';
import BuildInfo from '../../admin/BuildInfo';
import { useViewSaved } from '../../net/NetProvider.jsx';
import { dashboardCache } from '../../features/dashboard/sharedDashboard';
import { visibleExchangeRate } from '../../features/dashboard/dashboardLogic';
import { undoStore } from '../../features/undo/undoStore';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import useKeyboardInset from './keyboardInset';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  CreditCard,
  Laptop,
  FolderTree,
  LayoutGrid,
  Megaphone,
  Activity,
  FileText,
  ScrollText,
  Bug,
  Contact,
  BellRing,
  Landmark,
  TrendingUp,
  Truck,
  Settings,
  Users,
  ListChecks,
  Menu,
  Search,
  ExternalLink,
  LogOut,
  Volume2,
  VolumeX,
  ShieldCheck,
  UserCheck,
  ChevronRight,
  X,
  Tag,
  Images,
  Ticket,
  PanelTop,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppConfig } from '../../hooks/useAppConfig';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import {
  getAdminNavGroups,
  getAdminParentPath,
  getAdminRouteTitle,
  isTopLevelAdminRoute,
  isAdminDetailRoute,
} from '../../app/adminRoutes';
import { useIdleTimer } from '../../hooks/useIdleTimer';
import Sheet from '../common/Sheet';
import ConfirmDialog from './ConfirmDialog';
import OrderNumber from '../common/OrderNumber';
import AdminBell from './AdminBell';
import StatusChip from './StatusChip';
import { AdminHeaderContext } from './AdminHeaderContext';
import { formatBadgeCount, pendingTransfersOf } from '../../utils/badgeCount';
import styles from './AdminShell.module.css';

const ICON_MAP = {
  LayoutDashboard,
  Package,
  CreditCard,
  Laptop,
  FolderTree,
  Tag,
  LayoutGrid,
  Megaphone,
  Activity,
  FileText,
  ScrollText,
  Bug,
  Contact,
  BellRing,
  Landmark,
  TrendingUp,
  Truck,
  Settings,
  Users,
  ListChecks,
  Images,
  Ticket,
  PanelTop,
};

export default function AdminShell({ children }) {
  const viewSaved = useViewSaved();
  const { user, logout } = useAuth();
  const { config: appConfig } = useAppConfig();
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = user?.role === 'admin';
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [activeRate, setActiveRate] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [pageHeader, setPageHeader] = useState(null); // { title, status } from the open detail page

  // S5: Mobile search overlay state
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  // Global Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSearchIndex, setActiveSearchIndex] = useState(-1);

  const searchContainerRef = useRef(null);
  const searchDebounceRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const searchSeqRef = useRef(0);

  // S10: Single reusable AudioContext created lazily on user gesture
  const audioContextRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const initOrGetAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioContextRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioContextRef.current = new AudioCtx();
      }
    }
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        initOrGetAudioContext();
      }
      return next;
    });
  };

  const playChime = useCallback(() => {
    if (!soundEnabledRef.current) return;
    try {
      const ctx = initOrGetAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Audio context may be restricted by browser policy
    }
  }, [initOrGetAudioContext]);

  // S7 & S8: Idle Timer with live countdown and proper logout flow
  const [idleCountdown, setIdleCountdown] = useState(120);

  const handleLogout = useCallback(async () => {
    undoStore.clear();
    await logout();
    navigate('/login');
  }, [logout, navigate]);

  const handleIdleTimeout = useCallback(async () => {
    undoStore.clear();
    await logout();
    navigate('/login?reason=idle');
  }, [logout, navigate]);

  const { isWarning, resetTimer } = useIdleTimer({
    onTimeout: handleIdleTimeout,
  });

  useEffect(() => {
    let timer;
    if (isWarning) {
      setIdleCountdown(120);
      timer = setInterval(() => {
        setIdleCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isWarning]);

  // S9: badge refresh on load and on focus (no polling, no chime on first load)
  const prevCountRef = useRef(-1);
  const pollRef = useRef(null);
  useKeyboardInset(); // action bars follow the on-screen keyboard; they are never hidden
  const shellFocus = useFocusRefresh(() => pollRef.current?.());

  useEffect(() => {
    const poll = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await dashboardCache.get();
        if (res.data) {
          const count = pendingTransfersOf(res.data);
          if (prevCountRef.current !== -1 && count > prevCountRef.current && soundEnabledRef.current) {
            playChime();
          }
          prevCountRef.current = count;
          setPendingPaymentsCount(count);

          setActiveRate(visibleExchangeRate(user?.role, res.data)?.rate_sdg || null);

          if (typeof document !== 'undefined') {
            document.title =
              count > 0
                ? `(${formatBadgeCount(count)}) ${adminAr.brand.name} - الإدارة`
                : `${adminAr.brand.name} - الإدارة`;
          }
        }
      } catch {
        // Silent failure during polling
      }
    };

    pollRef.current = poll;
    poll();
    shellFocus.markLoaded();
    // No timer (docs/HOSTING-LIMITS.md): refreshed on focus, at most once a minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playChime, isAdmin, user?.role]);

  // S6: Global Search Execution with keyboard navigation & outside click close
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      setSearchOpen(false);
      setActiveSearchIndex(-1);
      return;
    }

    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(async () => {
      const mySeq = ++searchSeqRef.current; // an older, slower answer must not overwrite a newer one
      setSearchLoading(true);
      setSearchOpen(true);
      setActiveSearchIndex(-1);
      try {
        const q = searchQuery.trim();
        const [ordersRes, prodsRes] = await Promise.allSettled([
          adminApi.getOrders({ q, per_page: 5 }),
          isAdmin ? adminApi.getProducts({ q, per_page: 5 }) : Promise.resolve({ data: [] }),
        ]);

        const orders = ordersRes.status === 'fulfilled' ? ordersRes.value.data || [] : [];
        const products = prodsRes.status === 'fulfilled' ? prodsRes.value.data || [] : [];

        if (mySeq === searchSeqRef.current) setSearchResults({ orders, products });
      } catch {
        if (mySeq === searchSeqRef.current) setSearchResults({ orders: [], products: [] });
      } finally {
        if (mySeq === searchSeqRef.current) setSearchLoading(false);
      }
    }, 280);

    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery, isAdmin]);

  // S6: Close search on outside click & route change
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setSearchQuery('');
  }, [location.pathname]);

  // S5: Focus search input on mobile search open
  useEffect(() => {
    if (mobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  // S6: Keyboard navigation for search dropdown
  const allSearchItems = [
    ...(searchResults?.orders?.map((ord) => ({
      type: 'order',
      id: ord.order_number,
      url: `/admin/orders/${ord.order_number}`,
      primary: `#${ord.order_number}`,
      secondary: `${ord.customer_name} (${ord.customer_phone})`,
      phone: ord.customer_phone,
    })) || []),
    ...(searchResults?.products?.map((prod) => ({
      type: 'product',
      id: prod.id,
      url: `/admin/products/${prod.id}/edit`,
      primary: prod.name,
      secondary: `${prod.price_aed} (${adminAr.brand.forAdminOnly})`,
    })) || []),
  ];

  const handleSearchKeyDown = (e) => {
    if (!searchOpen || allSearchItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSearchIndex((prev) => (prev + 1 < allSearchItems.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSearchIndex((prev) => (prev > 0 ? prev - 1 : allSearchItems.length - 1));
    } else if (e.key === 'Enter' && activeSearchIndex >= 0) {
      e.preventDefault();
      const item = allSearchItems[activeSearchIndex];
      if (item) {
        navigate(item.url);
        setSearchOpen(false);
        setMobileSearchOpen(false);
        setSearchQuery('');
      }
    }
  };

  // Keyboard shortcut for search (/ or Ctrl+K)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (e) => {
      if (
        (e.key === '/' || (e.ctrlKey && e.key === 'k') || (e.metaKey && e.key === 'k')) &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        document.getElementById('admin-global-search')?.focus();
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // S1 & S2 & S3: Smart Back Navigation
  const isDetailOrSubRoute = !isTopLevelAdminRoute(location.pathname);
  const hideTabBar = isAdminDetailRoute(location.pathname);

  const handleSmartBack = () => {
    if (typeof window !== 'undefined' && window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate(getAdminParentPath(location.pathname));
    }
  };

  const currentPageTitle = getAdminRouteTitle(location.pathname);
  const navGroups = getAdminNavGroups(user?.role, appConfig.feature_flags);

  return (
    <div className={styles.layout}>
      {/* ====================================================================
          Desktop & Tablet Sidebar
          ==================================================================== */}
      <aside className={styles.sidebar}>
        {/* Brand Header */}
        <div className={styles.sidebarHeader}>
          <div className={styles.brandInfo}>
            <span className={styles.brandTitle}>
              Wex <span className={styles.brandAccent}>لوحة الإدارة</span>
            </span>
            <span className={styles.brandSubtitle}>لوحة العمليات</span>
          </div>
        </div>

        {/* User Role Card */}
        <div className={styles.userCard}>
          <div className={styles.userAvatar}>
            {isAdmin ? <ShieldCheck size={18} /> : <UserCheck size={18} />}
          </div>
          <div className={styles.userDetails}>
            <span className={styles.userName}>{user?.name || 'طاقم العمل'}</span>
            <span className={styles.userRoleBadge}>
              {isAdmin ? adminAr.brand.roleAdmin : adminAr.brand.roleStaff}
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className={styles.navMenu} aria-label="أقسام لوحة الإدارة">
          {navGroups.map((group) => (
            <React.Fragment key={group.id}>
              <div className={styles.navGroupHeader}>{group.label}</div>
              {group.items.map((item) => {
                const IconComp = ICON_MAP[item.icon] || LayoutDashboard;
                const badgeCount = item.badgeKey === "pendingPayments" ? pendingPaymentsCount : 0;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/admin" || item.path === "/admin/settings"}
                    title={item.title}
                    aria-label={item.title}
                    className={({ isActive }) =>
                      `${styles.navItem} ${isActive ? styles.activeNav : ""}`
                    }
                  >
                    <IconComp size={20} className={styles.navIcon} />
                    <span className={styles.navLabel}>{item.title}</span>
                    {badgeCount > 0 && (
                      <span
                        className={styles.navBadge}
                        aria-label={`${badgeCount} تحويل بانتظار المراجعة`}
                      >
                        {formatBadgeCount(badgeCount)}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className={styles.sidebarFooter}>
          <Link
            to="/"
            className={styles.storeLink}
            target="_blank"
            rel="noopener noreferrer"
            title={adminAr.brand.storeFrontLink}
            aria-label={adminAr.brand.storeFrontLink}
          >
            <ExternalLink size={16} />
            <span className={styles.storeLinkLabel}>{adminAr.brand.storeFrontLink}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className={styles.logoutBtn}
            title={adminAr.brand.logout}
            aria-label={adminAr.brand.logout}
          >
            <LogOut size={16} />
            <span className={styles.logoutBtnLabel}>{adminAr.brand.logout}</span>
          </button>
        </div>
      </aside>

      {/* ====================================================================
          Main Content Container
          ==================================================================== */}
      <div className={styles.mainContainer}>
        {/* Top Bar */}
        <header className={styles.topBar}>
          {/* Mobile Header Elements */}
          <div className={styles.mobileTopRow}>
            {/* S1 & S2 & S3: Back button only on subroutes, with ChevronRight */}
            {isDetailOrSubRoute && (
              <button
                type="button"
                onClick={handleSmartBack}
                className={styles.mobileBackBtn}
                aria-label="رجوع إلى الصفحة السابقة"
                title="رجوع"
              >
                <ChevronRight size={22} />
              </button>
            )}

            {/* S4: Dynamic page title */}
            {pageHeader ? (
              <span className={styles.mobileTitleStack}>
                <bdi dir="ltr" className={styles.mobileBarTitle}>{pageHeader.title}</bdi>
                {pageHeader.status ? <StatusChip status={pageHeader.status} size="sm" /> : null}
              </span>
            ) : (
              <span className={styles.mobileBarTitle}>{currentPageTitle}</span>
            )}

            {/* S15: Compact exchange rate chip on mobile for dashboard */}
            {activeRate && location.pathname === '/admin' && (
              <span className={styles.mobileRateChip}>{activeRate} ج.س</span>
            )}
          </div>

          {/* Desktop Global Search Bar */}
          <div ref={searchContainerRef} className={styles.searchContainer}>
            <div className={styles.searchInputWrapper}>
              <Search size={18} className={styles.searchIcon} aria-hidden="true" />
              <input
                id="admin-global-search"
                type="search"
                className={styles.searchInput}
                placeholder={isAdmin ? adminAr.common.globalSearchPlaceholder : 'ابحث برقم الطلب أو هاتف العميل'}
                aria-label="بحث شامل"
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchQuery.trim() && setSearchOpen(true)}
                onKeyDown={handleSearchKeyDown}
                aria-autocomplete="list"
                aria-controls="admin-search-listbox"
                aria-expanded={searchOpen}
              />
              <kbd className={styles.searchKbd}>/</kbd>
            </div>

            {/* S6: Global Search Results Dropdown with role="listbox" & role="option" */}
            {searchOpen && searchResults && (
              <div
                id="admin-search-listbox"
                className={styles.searchDropdown}
                role="listbox"
                aria-label="نتائج البحث السريع"
              >
                {searchLoading ? (
                  <div className={styles.searchMsg}>{adminAr.common.loading}</div>
                ) : searchResults.orders.length === 0 && searchResults.products.length === 0 ? (
                  <div className={styles.searchMsg}>{adminAr.common.globalSearchNoResults}</div>
                ) : (
                  <>
                    {searchResults.orders.length > 0 && (
                      <div className={styles.searchGroup}>
                        <div className={styles.searchGroupTitle}>{adminAr.nav.orders}</div>
                        {searchResults.orders.map((ord, idx) => {
                          const isFocused = activeSearchIndex === idx;
                          return (
                            <Link
                              key={ord.order_number}
                              to={`/admin/orders/${ord.order_number}`}
                              className={`${styles.searchItem} ${isFocused ? styles.activeSearchItem : ''}`}
                              role="option"
                              aria-selected={isFocused}
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                            >
                              <span className={styles.searchItemPrimary}>
                                <OrderNumber value={ord.order_number} withHash />
                              </span>
                              <span className={styles.searchItemSecondary}>
                                {ord.customer_name}{' '}
                                {ord.customer_phone && (
                                  <bdi dir="ltr">({ord.customer_phone})</bdi>
                                )}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    {searchResults.products.length > 0 && (
                      <div className={styles.searchGroup}>
                        <div className={styles.searchGroupTitle}>{adminAr.nav.products}</div>
                        {searchResults.products.map((prod, idx) => {
                          const itemIdx = searchResults.orders.length + idx;
                          const isFocused = activeSearchIndex === itemIdx;
                          return (
                            <Link
                              key={prod.id}
                              to={`/admin/products/${prod.id}/edit`}
                              className={`${styles.searchItem} ${isFocused ? styles.activeSearchItem : ''}`}
                              role="option"
                              aria-selected={isFocused}
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                            >
                              <span className={styles.searchItemPrimary}>{prod.name}</span>
                              <span className={styles.searchItemSecondary}>
                                {prod.price_aed} ({adminAr.brand.forAdminOnly})
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Top Bar End Actions */}
          <div className={styles.topBarActions}>
            {/* S5: Mobile Search Icon Button */}
            <button
              type="button"
              className={styles.mobileSearchBtn}
              onClick={() => setMobileSearchOpen(true)}
              title="بحث سريع"
              aria-label="فتح البحث السريع"
            >
              <Search size={20} />
            </button>

            {/* Desktop Live Exchange Rate Indicator */}
            {activeRate && (
              <div className={styles.rateChip} title="سعر الصرف الحالي (للإدارة فقط)">
                <span className={styles.rateChipDot} />
                <span className={styles.rateChipText}>{activeRate} ج.س / درهم</span>
                <span className={styles.adminOnlyBadge}>{adminAr.brand.forAdminOnly}</span>
              </div>
            )}

            <AdminBell onNew={playChime} pendingTransfers={pendingPaymentsCount} />

            {/* New-order alert sound: on/off is shown by the icon, the colour and aria-pressed */}
            <button
              type="button"
              className={`${styles.iconBtn} ${soundEnabled ? styles.iconBtnOn : ''}`}
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              aria-label="تنبيه صوتي للطلبات الجديدة"
              title={soundEnabled ? 'التنبيه الصوتي مفعّل. اضغط لإيقافه' : 'التنبيه الصوتي متوقف. اضغط لتفعيله'}
            >
              {soundEnabled ? (
                <Volume2 size={18} className={styles.soundActive} aria-hidden="true" />
              ) : (
                <VolumeX size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>
        <NetLine layout="admin" onViewSaved={viewSaved} />

        {/* Page Main Content */}
        <div className={styles.pageContent} id="admin-main-content">
          <AdminHeaderContext.Provider value={setPageHeader}>{children}</AdminHeaderContext.Provider>
        </div>
      </div>

      {/* ====================================================================
          S5: Mobile Full-Screen Search Overlay (< 768px)
          ==================================================================== */}
      {/* Mobile search goes through the shared Sheet: layer stack, focus trap, Escape and focus return (A24). */}
      <Sheet
        isOpen={mobileSearchOpen}
        onClose={() => {
          setMobileSearchOpen(false);
          setSearchQuery('');
        }}
        title="البحث السريع في الإدارة"
        className={styles.mobileSearchSheet}
      >
          <div className={styles.mobileSearchHeader}>
            <div className={styles.mobileSearchInputBox}>
              <Search size={18} className={styles.searchIcon} aria-hidden="true" />
              <input
                ref={mobileSearchInputRef}
                type="search"
                className={styles.mobileSearchInput}
                placeholder={isAdmin ? 'ابحث برقم الطلب، هاتف العميل، أو اسم الجهاز...' : 'ابحث برقم الطلب أو هاتف العميل'}
                aria-label="بحث شامل"
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className={styles.clearSearchBtn}
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح نص البحث"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className={styles.mobileSearchResults}>
            {searchLoading ? (
              <div className={styles.searchMsg}>{adminAr.common.loading}</div>
            ) : !searchQuery.trim() ? (
              <div className={styles.searchHelperMsg}>
                يمكنك البحث بأرقام الطلبات (WEX-...) أو أرقام هواتف العملاء أو أسماء المنتجات.
              </div>
            ) : searchResults &&
              searchResults.orders.length === 0 &&
              searchResults.products.length === 0 ? (
              <div className={styles.searchMsg}>{adminAr.common.globalSearchNoResults}</div>
            ) : (
              searchResults && (
                <>
                  {searchResults.orders.length > 0 && (
                    <div className={styles.searchGroup}>
                      <div className={styles.searchGroupTitle}>{adminAr.nav.orders}</div>
                      {searchResults.orders.map((ord) => (
                        <Link
                          key={ord.order_number}
                          to={`/admin/orders/${ord.order_number}`}
                          className={styles.mobileSearchItem}
                          onClick={() => {
                            setMobileSearchOpen(false);
                            setSearchQuery('');
                          }}
                        >
                          <span className={styles.searchItemPrimary}>
                            <OrderNumber value={ord.order_number} withHash />
                          </span>
                          <span className={styles.searchItemSecondary}>
                            {ord.customer_name}{' '}
                            {ord.customer_phone && (
                              <bdi dir="ltr">({ord.customer_phone})</bdi>
                            )}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.products.length > 0 && (
                    <div className={styles.searchGroup}>
                      <div className={styles.searchGroupTitle}>{adminAr.nav.products}</div>
                      {searchResults.products.map((prod) => (
                        <Link
                          key={prod.id}
                          to={`/admin/products/${prod.id}/edit`}
                          className={styles.mobileSearchItem}
                          onClick={() => {
                            setMobileSearchOpen(false);
                            setSearchQuery('');
                          }}
                        >
                          <span className={styles.searchItemPrimary}>{prod.name}</span>
                          <span className={styles.searchItemSecondary}>
                            {prod.price_aed} ({adminAr.brand.forAdminOnly})
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              )
            )}
          </div>
      </Sheet>

      {/* ====================================================================
          S12 & S14: Phone Bottom Tab Bar (< 768px) — Exactly 5 slots for all
          ==================================================================== */}
      {!hideTabBar && (
      <nav className={styles.bottomTabBar} aria-label="شريط التنقل الرئيسي">
        {/* Slot 1: Dashboard */}
        <NavLink
          to="/admin"
          end
          className={({ isActive }) => `${styles.tabItem} ${isActive ? styles.activeTab : ''}`}
        >
          <LayoutDashboard size={20} />
          <span>{adminAr.nav.dashboard}</span>
        </NavLink>

        {/* Slot 2: Orders */}
        <NavLink
          to="/admin/orders"
          className={({ isActive }) => `${styles.tabItem} ${isActive ? styles.activeTab : ''}`}
        >
          <Package size={20} />
          <span>{adminAr.nav.orders}</span>
        </NavLink>

        {/* Slot 3: Payments */}
        <NavLink
          to="/admin/payments"
          className={({ isActive }) => `${styles.tabItem} ${isActive ? styles.activeTab : ''}`}
        >
          <div className={styles.tabIconWrapper}>
            <CreditCard size={20} />
            {pendingPaymentsCount > 0 && (
              <span className={styles.tabBadge} aria-label={`${pendingPaymentsCount} تحويل بانتظار المراجعة`}>{formatBadgeCount(pendingPaymentsCount)}</span>
            )}
          </div>
          <span>{adminAr.nav.payments}</span>
        </NavLink>

        {/* Slot 4: Products for Admin, Announcements for Staff (consistent 5 slots) */}
        {isAdmin ? (
          <NavLink
            to="/admin/products"
            className={({ isActive }) => `${styles.tabItem} ${isActive ? styles.activeTab : ''}`}
          >
            <Laptop size={20} />
            <span>{adminAr.nav.products}</span>
          </NavLink>
        ) : (
          <NavLink
            to="/admin/announcements"
            className={({ isActive }) => `${styles.tabItem} ${isActive ? styles.activeTab : ''}`}
          >
            <PanelTop size={20} />
            <span>{adminAr.nav.announcements}</span>
          </NavLink>
        )}

        {/* Slot 5: More */}
        <button
          type="button"
          onClick={() => setMoreSheetOpen(true)}
          className={styles.tabItem}
          aria-label={adminAr.nav.more}
        >
          <Menu size={20} />
          <span>{adminAr.nav.more}</span>
        </button>
      </nav>
      )}

      {/* ====================================================================
          Mobile "More" Menu Sheet (< 768px)
          ==================================================================== */}
      <Sheet
        isOpen={moreSheetOpen}
        onClose={() => setMoreSheetOpen(false)}
        title={adminAr.nav.more}
      >
        <div className={styles.moreSheetList}>
          {navGroups.map((group) => (
            <React.Fragment key={group.id}>
              <div className={styles.navGroupHeader} style={{ paddingInlineStart: "8px", marginTop: "8px" }}>
                {group.label}
              </div>
              {group.items.map((item) => {
                const IconComp = ICON_MAP[item.icon] || LayoutDashboard;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={styles.moreItem}
                    onClick={() => setMoreSheetOpen(false)}
                  >
                    <IconComp size={20} />
                    <span>{item.title}</span>
                  </Link>
                );
              })}
            </React.Fragment>
          ))}

          <Link to="/" className={styles.moreItem} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={20} />
            <span>{adminAr.brand.storeFrontLink}</span>
          </Link>

          <button
            type="button"
            className={`${styles.moreItem} ${styles.moreLogout}`}
            onClick={async () => {
              setMoreSheetOpen(false);
              await handleLogout();
            }}
          >
            <LogOut size={20} />
            <span>{adminAr.brand.logout}</span>
          </button>
          <BuildInfo />
        </div>
      </Sheet>

      {/* ====================================================================
          S7: Idle Inactivity Warning Dialog with countdown and proper onCancel
          ==================================================================== */}
      <ConfirmDialog
        isOpen={isWarning}
        onClose={resetTimer}
        onConfirm={resetTimer}
        onCancel={handleIdleTimeout}
        title={adminAr.common.idleWarningTitle}
        description={`${adminAr.common.idleWarningDesc} سيتم إنهاء الجلسة تلقائياً خلال ${idleCountdown} ثانية.`}
        confirmLabel={adminAr.common.stayLoggedIn}
        cancelLabel={adminAr.brand.logout}
        variant="warning"
      />
    </div>
  );
}
