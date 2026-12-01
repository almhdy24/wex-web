/**
 * Single Source of Truth for all Admin Routes, Navigation Groups, Bottom Tabs, and Titles.
 * Consumed by router.jsx, AdminShell.jsx, and e2e/tests/admin-crawler.spec.js.
 */

export const ADMIN_NAV_GROUPS = [
  { id: 'ops', label: 'العمليات' },
  { id: 'store', label: 'المتجر' },
  { id: 'content', label: 'المحتوى' },
  { id: 'system', label: 'النظام' },
];

export const ADMIN_ROUTES = [
  {
    path: '/admin',
    title: 'اليوم',
    group: 'ops',
    icon: 'LayoutDashboard',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
  },
  {
    path: '/admin/orders',
    title: 'الطلبات',
    group: 'ops',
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
    group: 'ops',
    icon: 'Contact',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/alerts',
    title: 'طلبات الإشعار عند التوفر',
    group: 'ops',
    icon: 'BellRing',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/payments',
    title: 'المدفوعات',
    group: 'ops',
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
    group: 'store',
    icon: 'Laptop',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
    inBottomBar: true,
    badgeKey: 'lowStock',
  },
  {
    path: '/admin/categories',
    title: 'الفئات',
    group: 'store',
    icon: 'FolderTree',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/brands',
    title: 'الماركات',
    group: 'store',
    icon: 'Tag',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/rates',
    title: 'الأسعار',
    group: 'store',
    icon: 'TrendingUp',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/shipping-zones',
    title: 'مناطق التوصيل',
    group: 'store',
    icon: 'Truck',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/payment-accounts',
    title: 'حسابات الدفع',
    group: 'store',
    icon: 'Landmark',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/recent-purchases',
    title: 'المشتريات الأخيرة',
    group: 'store',
    icon: 'Activity',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/coupons',
    title: 'قسائم الخصم',
    group: 'store',
    icon: 'Ticket',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/promotions',
    title: 'العروض والبنرات',
    group: 'content',
    icon: 'Megaphone',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/hero-slides',
    title: 'الشرائح',
    group: 'content',
    icon: 'Sliders',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/home-sections',
    title: 'أقسام الرئيسية',
    group: 'content',
    icon: 'LayoutGrid',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/announcements',
    title: 'الإعلانات',
    group: 'content',
    icon: 'Megaphone',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/media',
    title: 'المكتبة',
    group: 'content',
    icon: 'Images',
    allowedRoles: ['staff', 'admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/faq',
    title: 'الأسئلة',
    group: 'content',
    icon: 'HelpCircle',
    allowedRoles: ['admin'],
    isTopLevel: true,
    showInNav: true,
  },
  {
    path: '/admin/pages',
    title: 'الصفحات',
    group: 'content',
    icon: 'FileText',
    allowedRoles: ['admin'],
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
  // Detail / Form sub-routes
  {
    path: '/admin/products/new',
    title: 'إضافة جهاز جديد',
    group: 'store',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/products',
  },
  {
    path: '/admin/products/:id/edit',
    title: 'تعديل الجهاز',
    group: 'store',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/products',
  },
  {
    path: '/admin/promotions/new',
    title: 'عرض جديد',
    group: 'content',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/promotions',
  },
  {
    path: '/admin/promotions/:id/edit',
    title: 'تعديل العرض',
    group: 'content',
    allowedRoles: ['admin'],
    isTopLevel: false,
    showInNav: false,
    parentPath: '/admin/promotions',
  },
  {
    path: '/admin/orders/:orderNumber',
    title: 'تفاصيل الطلب',
    group: 'ops',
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

export function getAdminNavGroups(role) {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: ADMIN_ROUTES.filter(
      (r) => r.showInNav && r.group === group.id && (!role || r.allowedRoles.includes(role))
    ),
  })).filter((g) => g.items.length > 0);
}
