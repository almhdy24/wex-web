/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { adminChildRoutes } from '../app/router';
import { ADMIN_ROUTES, getAdminNavGroups, getAdminParentPath, getAdminRouteTitle } from '../app/adminRoutes';
import { can } from '../features/staff/permissions';

describe('admin routes come from ADMIN_ROUTES (A46)', () => {
  const children = adminChildRoutes();

  it('has exactly one router child per route (the dashboard is the index) with the same guard roles', () => {
    const expected = ADMIN_ROUTES.filter((r) => r.path !== '/admin');
    expect(children.map((c) => `/admin/${c.path}`)).toEqual(expected.map((r) => r.path));
    children.forEach((c, i) => expect(c.element.props.allowedRoles).toEqual(expected[i].allowedRoles));
  });

  it('customers and alerts are read for staff and admin, listed in the ops group', () => {
    const ops = getAdminNavGroups('staff').find((g) => g.id === 'sales').items.map((i) => i.path);
    expect(ops).toEqual(expect.arrayContaining(['/admin/customers', '/admin/alerts']));
    expect(can('staff', 'customers.view')).toBe(true);
    expect(can('staff', 'alerts.view')).toBe(true);
    expect(getAdminNavGroups('staff').flatMap((g) => g.items).some((i) => i.path === '/admin/users')).toBe(false);
  });

  it('staff may open the stored pages (read-only); the old FAQ screen is gone', () => {
    const staff = getAdminNavGroups('staff').flatMap((g) => g.items).map((i) => i.path);
    expect(staff).toContain('/admin/pages');
    expect(ADMIN_ROUTES.some((r) => r.path === '/admin/faq')).toBe(false);
  });

  it('knows the parent of settings/specs and of parameterised sub-routes', () => {
    expect(getAdminParentPath('/admin/settings/specs')).toBe('/admin/settings');
    expect(getAdminParentPath('/admin/products/12/edit')).toBe('/admin/products');
    expect(getAdminParentPath('/admin/orders/WEX-1')).toBe('/admin/orders');
    expect(getAdminParentPath('/admin/unknown/deep')).toBe('/admin/unknown');
    expect(getAdminRouteTitle('/admin/customers')).toBe('العملاء');
  });
});
