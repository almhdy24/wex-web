import { describe, it, expect } from 'vitest';
import { can, filterByCapability, isForbidden, forbiddenAware, FORBIDDEN_MESSAGE } from '../features/staff/permissions';
import { ADMIN_ROUTES } from '../app/adminRoutes';

describe('staff permissions', () => {
  it('staff can work orders and payments but not manage the shop', () => {
    ['orders.view', 'orders.act', 'payments.review', 'media.manage'].forEach((c) => expect(can('staff', c)).toBe(true));
    ['products.manage', 'coupons.manage', 'settings.manage', 'users.manage', 'audit.view', 'push.manage', 'media.delete'].forEach((c) => expect(can('staff', c)).toBe(false));
  });
  it('admin can do everything known', () => {
    ['orders.act', 'products.manage', 'coupons.manage', 'settings.manage', 'users.manage', 'audit.view'].forEach((c) => expect(can('admin', c)).toBe(true));
  });
  it('unknown capability or role is denied', () => {
    expect(can('admin', 'made.up')).toBe(false);
    expect(can('customer', 'orders.view')).toBe(false);
    expect(can(undefined, 'orders.view')).toBe(false);
  });
  it('filters tiles by capability', () => {
    const tiles = [{ id: 'a' }, { id: 'b', cap: 'products.manage' }];
    expect(filterByCapability(tiles, 'staff').map((t) => t.id)).toEqual(['a']);
    expect(filterByCapability(tiles, 'admin').map((t) => t.id)).toEqual(['a', 'b']);
  });
  it('handles 403 gracefully', () => {
    expect(isForbidden({ status: 403 })).toBe(true);
    expect(isForbidden({ response: { status: 403 } })).toBe(true);
    expect(isForbidden({ status: 500 })).toBe(false);
    expect(forbiddenAware({ status: 403 }, 'x')).toBe(FORBIDDEN_MESSAGE);
    expect(forbiddenAware({ status: 500 }, 'x')).toBe('x');
  });
  it('admin-only routes in the nav agree with the helper', () => {
    const byPath = Object.fromEntries(ADMIN_ROUTES.map((r) => [r.path, r.allowedRoles]));
    expect(byPath['/admin/coupons']).toEqual(['admin']);
    expect(byPath['/admin/products']).toEqual(['admin']);
    expect(byPath['/admin/audit-logs']).toEqual(['admin']);
    expect(byPath['/admin/error-log']).toEqual(['admin']);
    expect(byPath['/admin/orders']).toContain('staff');
  });
});
