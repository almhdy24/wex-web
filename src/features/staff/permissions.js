/**
 * Staff vs admin capabilities, mirrored from the wex-api route filters (config/Routes.php, admin group).
 * The API is the authority (it answers 403); this helper only hides what would fail and avoids
 * wasted requests. Update both places together.
 */
export const ADMIN_ONLY = [
  'products.manage', 'coupons.manage', 'promotions.manage', 'settings.manage', 'users.manage', 'audit.view',
  'push.manage', 'rates.manage', 'shipping.manage', 'payment_accounts.manage', 'hosting.view', 'media.delete',
  'categories.manage', 'brands.manage', 'specs.manage',
];
export const STAFF_AND_ADMIN = [
  'orders.view', 'orders.act', 'orders.note', 'payments.review', 'media.manage', 'content.manage', 'dashboard.view', 'customers.view', 'alerts.view',
];

/** can('staff', 'orders.act') -> true; unknown capabilities are denied. */
export function can(role, capability) {
  if (role === 'admin') return ADMIN_ONLY.includes(capability) || STAFF_AND_ADMIN.includes(capability);
  if (role === 'staff') return STAFF_AND_ADMIN.includes(capability);
  return false;
}

/** Keeps items whose `cap` (if any) the role holds. */
export function filterByCapability(items, role) {
  return (items || []).filter((i) => !i.cap || can(role, i.cap));
}

export const FORBIDDEN_MESSAGE = 'ليس لديك صلاحية لهذا الإجراء. اطلب من مدير المتجر.';

export function isForbidden(error) {
  return (error?.status ?? error?.response?.status) === 403;
}

/** Message for a failed admin call: 403 gets the permission copy, the rest keep the mapped message. */
export function forbiddenAware(error, fallbackMessage) {
  return isForbidden(error) ? FORBIDDEN_MESSAGE : fallbackMessage;
}
