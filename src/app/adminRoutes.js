/**
 * Single Source of Truth for all Admin Routes, Navigation Groups, Bottom Tabs, and Titles.
 * Consumed by router.jsx, AdminShell.jsx, and e2e/tests/admin-crawler.spec.js.
 */

export const ADMIN_NAV_GROUPS = [
  { id: 'sales', label: 'المبيعات' },
  { id: 'catalog', label: 'الكتالوج' },
  { id: 'storefront', label: 'الواجهة' },
  { id: 'system', label: 'المحتوى والإعدادات' },
];

export const ADMIN_ROUTES = [
  {
    path: '/admin',
    title: 'اليوم',
    group: 'sales',
    icon: 'LayoutDashboard',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
  },
  {
    path: '/admin/orders',
    title: 'الطلبات',
    group: 'sales',
    icon: 'Package',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
    badgeKey: 'pendingOrders',
  },
  {
    path: '/admin/customers',
    title: 'العملاء',
    group: 'sales',
    icon: 'Contact',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/alerts',
    title: 'طلبات الإشعار عند التوفر',
    group: 'sales',
    icon: 'BellRing',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/payments',
    title: 'المدفوعات',
    group: 'sales',
    icon: 'CreditCard',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
    badgeKey: 'pendingPayments',
  },
  {
    path: '/admin/products',
    title: 'المنتجات',
    group: 'catalog',
    icon: 'Laptop',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
    badgeKey: 'lowStock',
  },
  {
    path: '/admin/categories',
    title: 'الأقسام',
    group: 'catalog',
    icon: 'FolderTree',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/brands',
    title: 'الماركات',
    group: 'catalog',
    icon: 'Tag',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/rates',
    title: 'الأسعار',
    group: 'system',
    icon: 'TrendingUp',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/shipping-zones',
    title: 'مناطق التوصيل',
    group: 'system',
    icon: 'Truck',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/payment-accounts',
    title: 'حسابات الدفع',
    group: 'system',
    icon: 'Landmark',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/recent-purchases',
    title: 'المشتريات الأخيرة',
    group: 'sales',
    icon: 'Activity',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/coupons',
    title: 'القسائم',
    featureFlag: 'coupons',
    group: 'sales',
    icon: 'Ticket',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/promotions',
    title: 'العروض والإعلانات',
    group: 'storefront',
    icon: 'Megaphone',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/home-sections',
    title: 'ترتيب الصفحة الرئيسية',
    group: 'storefront',
    icon: 'LayoutGrid',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/announcements',
    title: 'شريط الإعلان',
    group: 'storefront',
    icon: 'PanelTop',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/media',
    title: 'المكتبة',
    group: 'catalog',
    icon: 'Images',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/pages',
    title: 'الصفحات',
    group: 'system',
    icon: 'FileText',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/settings',
    title: 'الإعدادات',
    group: 'system',
    icon: 'Settings',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/settings/specs',
    title: 'المواصفات',
    group: 'system',
    parentPath: '/admin/settings',
    icon: 'ListChecks',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/users',
    title: 'المستخدمون',
    group: 'system',
    icon: 'Users',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/audit-logs',
    title: 'سجل العمليات',
    group: 'system',
    icon: 'ScrollText',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/error-log',
    title: 'سجل الأخطاء',
    group: 'system',
    icon: 'Bug',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  // Detail / Form sub-routes
  {
    path: '/admin/products/new',
    title: 'إضافة جهاز جديد',
    group: 'catalog',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/products',
  },
  {
    path: '/admin/products/:id/edit',
    title: 'تعديل الجهاز',
    group: 'catalog',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/products',
  },
  {
    path: '/admin/promotions/new',
    title: 'عرض جديد',
    group: 'storefront',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/promotions',
  },
  {
    path: '/admin/promotions/:id/edit',
    title: 'تعديل العرض',
    group: 'storefront',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/promotions',
  },
  {
    path: '/admin/orders/:orderNumber',
    title: 'تفاصيل الطلب',
    group: 'sales',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/orders',
  },
];

export const TOP_LEVEL_ADMIN_ROUTES = new Set(
  ADMIN_ROUTES.filter((r) => r.isTopLevel).map((r) => r.path)
);

export function isTopLevelAdminRoute(pathname) {
  return TOP_LEVEL_ADMIN_ROUTES.has(pathname);
}

/**
 * Detail / form screens (order, product, promotion ...): the phone bottom tab bar is hidden there so only ONE fixed
 * bar (the screen's action bar) remains; the back arrow in the header returns.
 */
export function isAdminDetailRoute(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '');
  return ADMIN_ROUTES.some((r) => !r.isTopLevel && new RegExp(`^${r.path.replace(/:[^/]+/g, '[^/]+')}$`).test(path));
}

export function getAdminRouteTitle(pathname) {
  const exact = ADMIN_ROUTES.find((r) => r.path === pathname);
  if (exact) return exact.title;
  if (pathname.startsWith('/admin/orders/')) return 'تفاصيل الطلب';
  if (pathname.startsWith('/admin/products/') && pathname.endsWith('/edit')) return 'تعديل الجهاز';
  return 'لوحة الإدارة';
}

/** Where 'back' goes when there is no history: the declared parent, else one path segment up. */
export function getAdminParentPath(pathname) {
  const exact = ADMIN_ROUTES.find((r) => r.path === pathname);
  if (exact?.parentPath) return exact.parentPath;
  const matched = ADMIN_ROUTES.find((r) => r.parentPath && r.path.includes(':') && new RegExp(`^${r.path.replace(/:[^/]+/g, '[^/]+')}$`).test(pathname));
  if (matched) return matched.parentPath;
  const segs = pathname.split('/').filter(Boolean);
  segs.pop();
  return segs.length ? `/${segs.join('/')}` : '/admin';
}

/**
 * Nav groups for a role. `flags` is /app-config feature_flags: an entry with `featureFlag` is hidden when
 * that flag is explicitly false (unknown or missing means on).
 */
export function getAdminNavGroups(role, flags) {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: ADMIN_ROUTES.filter(
      (r) => r.showInNav && r.group === group.id && (!role || r.allowedRoles.includes(role)) &&
        !(r.featureFlag && flags?.[r.featureFlag] === false)
    ),
  })).filter((g) => g.items.length > 0);
}
