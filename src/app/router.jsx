import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

// Layouts
import StoreLayout from '../layouts/StoreLayout';
import AdminLayout from '../layouts/AdminLayout';

// Common guards & errors
import { ADMIN_ROUTES } from './adminRoutes';
import { ProtectedRoute, RoleGuard, GuestRoute } from '../components/common/RouteGuard';
import NotFoundPage from '../pages/errors/NotFoundPage';
import RouteErrorPage from '../pages/errors/RouteErrorPage';
import OfflinePage from '../pages/errors/OfflinePage';
import Skeleton from '../components/common/Skeleton';

// Page Loader Fallback
function PageFallback() {
  return (
    <div style={{ maxWidth: '1200px', marginInline: 'auto', padding: 'var(--space-6) var(--space-4)' }}>
      <Skeleton height="36px" width="220px" style={{ marginBottom: 'var(--space-4)' }} />
      <Skeleton height="240px" borderRadius="var(--radius-lg)" />
    </div>
  );
}

const load = (Component) => (
  <Suspense fallback={<PageFallback />}>
    <Component />
  </Suspense>
);

// Store Pages (Lazy loaded for optimal bundle splitting)
const HomePage = lazy(() => import('../pages/store/HomePage'));
const CatalogPage = lazy(() => import('../pages/store/CatalogPage'));
const ProductDetailPage = lazy(() => import('../pages/store/ProductDetailPage'));
const CartPage = lazy(() => import('../pages/store/CartPage'));
const CheckoutPage = lazy(() => import('../pages/store/CheckoutPage'));
const OrdersPage = lazy(() => import('../pages/store/OrdersPage'));
const OrderDetailPage = lazy(() => import('../pages/store/OrderDetailPage'));
const AccountPage = lazy(() => import('../pages/store/AccountPage'));
const NotificationsPage = lazy(() => import('../pages/store/NotificationsPage'));
const ComparePage = lazy(() => import('../pages/store/ComparePage'));
const FavoritesPage = lazy(() => import('../pages/store/FavoritesPage'));
const OffersPage = lazy(() => import('../pages/store/OffersPage'));
const FaqPage = lazy(() => import('../pages/store/FaqPage'));
const StorePage = lazy(() => import('../pages/store/StorePage'));
const DeleteAccountPage = lazy(() => import('../pages/store/DeleteAccountPage'));

// Auth Pages
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const VerifyOtpPage = lazy(() => import('../pages/auth/VerifyOtpPage'));

// Admin Pages
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminOrdersPage = lazy(() => import('../pages/admin/AdminOrdersPage'));
const AdminOrderDetailPage = lazy(() => import('../pages/admin/AdminOrderDetailPage'));
const AdminPaymentsPage = lazy(() => import('../pages/admin/AdminPaymentsPage'));
const AdminProductsPage = lazy(() => import('../pages/admin/AdminProductsPage'));
const AdminProductFormPage = lazy(() => import('../pages/admin/AdminProductFormPage'));
const AdminCategoriesPage = lazy(() => import('../pages/admin/AdminCategoriesPage'));
const AdminBrandsPage = lazy(() => import('../pages/admin/AdminBrandsPage'));
const AdminRatesPage = lazy(() => import('../pages/admin/AdminRatesPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminSpecSchemaPage = lazy(() => import('../pages/admin/AdminSpecSchemaPage'));
const AdminShippingZonesPage = lazy(() => import('../pages/admin/AdminShippingZonesPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminCustomersPage = lazy(() => import('../pages/admin/AdminCustomersPage'));
const AdminAlertsPage = lazy(() => import('../pages/admin/AdminAlertsPage'));
const AdminAuditLogsPage = lazy(() => import('../pages/admin/AdminAuditLogsPage'));
const AdminPaymentAccountsPage = lazy(() => import('../pages/admin/AdminPaymentAccountsPage'));
const AdminAnnouncementsPage = lazy(() => import('../pages/admin/AdminAnnouncementsPage'));
const AdminRecentPurchasesPage = lazy(() => import('../pages/admin/AdminRecentPurchasesPage'));
const AdminHeroSlidesPage = lazy(() => import('../pages/admin/AdminHeroSlidesPage'));
const AdminPromotionsPage = lazy(() => import('../pages/admin/AdminPromotionsPage'));
const AdminPromotionFormPage = lazy(() => import('../pages/admin/AdminPromotionFormPage'));
const AdminHomeSectionsPage = lazy(() => import('../pages/admin/AdminHomeSectionsPage'));
const AdminFaqPage = lazy(() => import('../pages/admin/AdminFaqPage'));
const AdminCouponsPage = lazy(() => import('../pages/admin/AdminCouponsPage'));
const AdminMediaPage = lazy(() => import('../pages/admin/AdminMediaPage'));
const AdminPagesPage = lazy(() => import('../pages/admin/AdminPagesPage'));

// Admin pages by path. The guards and paths come from ADMIN_ROUTES (single source of truth, A46), so a
// route cannot be added to the nav without a page, nor guarded differently from what the nav shows.
const ADMIN_PAGES = {
  '/admin/orders': AdminOrdersPage,
  '/admin/orders/:orderNumber': AdminOrderDetailPage,
  '/admin/payments': AdminPaymentsPage,
  '/admin/customers': AdminCustomersPage,
  '/admin/alerts': AdminAlertsPage,
  '/admin/announcements': AdminAnnouncementsPage,
  '/admin/recent-purchases': AdminRecentPurchasesPage,
  '/admin/payment-accounts': AdminPaymentAccountsPage,
  '/admin/promotions': AdminPromotionsPage,
  '/admin/promotions/new': AdminPromotionFormPage,
  '/admin/promotions/:id/edit': AdminPromotionFormPage,
  '/admin/hero-slides': AdminHeroSlidesPage,
  '/admin/home-sections': AdminHomeSectionsPage,
  '/admin/coupons': AdminCouponsPage,
  '/admin/media': AdminMediaPage,
  '/admin/faq': AdminFaqPage,
  '/admin/pages': AdminPagesPage,
  '/admin/products': AdminProductsPage,
  '/admin/products/new': AdminProductFormPage,
  '/admin/products/:id/edit': AdminProductFormPage,
  '/admin/categories': AdminCategoriesPage,
  '/admin/brands': AdminBrandsPage,
  '/admin/rates': AdminRatesPage,
  '/admin/shipping-zones': AdminShippingZonesPage,
  '/admin/settings': AdminSettingsPage,
  '/admin/settings/specs': AdminSpecSchemaPage,
  '/admin/users': AdminUsersPage,
  '/admin/audit-logs': AdminAuditLogsPage,
};

export function adminChildRoutes() {
  return ADMIN_ROUTES.filter((r) => r.path !== '/admin').map((r) => {
    const Page = ADMIN_PAGES[r.path];
    if (!Page) throw new Error(`No page registered for ${r.path}`);
    return {
      path: r.path.slice('/admin/'.length),
      element: <RoleGuard allowedRoles={r.allowedRoles}>{load(Page)}</RoleGuard>,
    };
  });
}

export const router = createBrowserRouter([
  // Public Storefront Routes
  {
    path: '/',
    element: <StoreLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: load(HomePage) },
      { path: 'products', element: load(CatalogPage) },
      { path: 'catalog', element: load(CatalogPage) },
      { path: 'products/:slug', element: load(ProductDetailPage) },
      { path: 'compare', element: load(ComparePage) },
      { path: 'offers', element: load(OffersPage) },
      { path: 'store', element: <Navigate to="/products" replace /> },
      { path: 'favorites', element: load(FavoritesPage) },
      { path: 'wishlist', element: load(FavoritesPage) },
      { path: 'faq', element: load(FaqPage) },
      // Store pages come ONLY from the API (edited in /admin/pages); no built-in text. The server serves static HTML
      // for the eight public paths on a plain load; these routes serve client-side navigation.
      { path: 'p/:slug', element: load(StorePage) },
      // The API's server-rendered previews and sitemap publish store pages at /pages/<slug>.
      { path: 'pages/:slug', element: load(StorePage) },
      { path: 'about', element: <Suspense fallback={<PageFallback />}><StorePage slug="about" /></Suspense> },
      { path: 'privacy', element: <Suspense fallback={<PageFallback />}><StorePage slug="privacy" /></Suspense> },
      { path: 'privacy-policy', element: <Navigate to="/privacy" replace /> },
      { path: 'terms', element: <Suspense fallback={<PageFallback />}><StorePage slug="terms" /></Suspense> },
      { path: 'returns', element: <Suspense fallback={<PageFallback />}><StorePage slug="returns" /></Suspense> },
      { path: 'delivery', element: <Suspense fallback={<PageFallback />}><StorePage slug="delivery" /></Suspense> },
      { path: 'contact', element: <Suspense fallback={<PageFallback />}><StorePage slug="contact" /></Suspense> },
      { path: 'delete-account', element: <Suspense fallback={<PageFallback />}><StorePage slug="delete-account" /></Suspense> },
      // The real deletion form (the static /delete-account page links {{delete_account_form}} here).
      { path: 'delete-account/request', element: load(DeleteAccountPage) },
      {
        path: 'login',
        element: (
          <GuestRoute>
            {load(LoginPage)}
          </GuestRoute>
        ),
      },
      {
        path: 'auth/verify',
        element: (
          <GuestRoute>
            {load(VerifyOtpPage)}
          </GuestRoute>
        ),
      },
      { path: 'cart', element: load(CartPage) },
      { path: 'checkout', element: load(CheckoutPage) },
      {
        path: 'orders',
        element: (
          <ProtectedRoute>
            {load(OrdersPage)}
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/:orderNumber',
        element: (
          <ProtectedRoute>
            {load(OrderDetailPage)}
          </ProtectedRoute>
        ),
      },
      {
        path: 'account',
        element: (
          <ProtectedRoute>
            {load(AccountPage)}
          </ProtectedRoute>
        ),
      },
      {
        path: 'notifications',
        element: (
          <ProtectedRoute>
            {load(NotificationsPage)}
          </ProtectedRoute>
        ),
      },
      { path: 'offline', element: <OfflinePage /> },
      { path: '404', element: <NotFoundPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },

  // Administration Routes (Staff & Admin)
  {
    path: '/admin',
    element: (
      <RoleGuard allowedRoles={['staff', 'admin']}>
        <AdminLayout />
      </RoleGuard>
    ),
    errorElement: <RouteErrorPage homePath="/admin" />,
    children: [
      { index: true, element: load(AdminDashboardPage) },
      ...adminChildRoutes(),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
