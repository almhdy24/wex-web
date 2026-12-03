import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ADMIN_ROUTES, getAdminNavGroups } from '../app/adminRoutes';

const read = (p) => readFileSync(resolve(__dirname, '../..', p), 'utf8');
const titles = (groups, id) => groups.find((g) => g.id === id)?.items.map((i) => i.title);

describe('admin navigation (C.5 area 4)', () => {
  const admin = getAdminNavGroups('admin');
  const all = admin.flatMap((g) => g.items);

  it('the More sheet groups are المبيعات / الكتالوج / الواجهة / المحتوى والإعدادات in this order', () => {
    expect(admin.map((g) => g.label)).toEqual(['المبيعات', 'الكتالوج', 'الواجهة', 'المحتوى والإعدادات']);
  });

  it('puts the named entries under their headings', () => {
    expect(titles(admin, 'sales')).toEqual(expect.arrayContaining(['الطلبات', 'المدفوعات', 'المشتريات الأخيرة', 'القسائم']));
    expect(titles(admin, 'catalog')).toEqual(expect.arrayContaining(['المنتجات', 'الأقسام', 'المكتبة']));
    expect(titles(admin, 'storefront')).toEqual(['العروض والإعلانات', 'ترتيب الصفحة الرئيسية', 'شريط الإعلان']);
    expect(titles(admin, 'system')).toEqual(expect.arrayContaining(['الصفحات', 'الإعدادات']));
  });

  it('every entry has a unique icon and a unique label', () => {
    const icons = all.map((i) => i.icon);
    const labels = all.map((i) => i.title);
    expect(icons.every(Boolean)).toBe(true);
    expect(icons.filter((x, i) => icons.indexOf(x) !== i)).toEqual([]);
    expect(labels.filter((x, i) => labels.indexOf(x) !== i)).toEqual([]);
  });

  it('every nav entry belongs to a declared group (nothing falls off the sheet)', () => {
    const visible = ADMIN_ROUTES.filter((r) => r.showInNav);
    expect(all.length).toBe(visible.length);
  });

  it('staff only see the entries their role allows', () => {
    const staff = getAdminNavGroups('staff').flatMap((g) => g.items);
    expect(staff.every((i) => i.allowedRoles.includes('staff'))).toBe(true);
    expect(staff.some((i) => i.path === '/admin/coupons')).toBe(false);
    expect(staff.some((i) => i.path === '/admin/orders')).toBe(true);
  });

  it('hides the coupons entry when the coupons feature flag is off, shows it otherwise', () => {
    const paths = (flags) => getAdminNavGroups('admin', flags).flatMap((g) => g.items).map((i) => i.path);
    expect(paths({ coupons: false })).not.toContain('/admin/coupons');
    expect(paths({ coupons: true })).toContain('/admin/coupons');
    expect(paths(undefined)).toContain('/admin/coupons');
  });

  it('the announcement bar has its own name', () => {
    expect(all.find((i) => i.path === '/admin/announcements').title).toBe('شريط الإعلان');
  });

  it('header icon buttons keep 44px targets and the sound toggle shows on/off', () => {
    const shell = read('src/components/admin/AdminShell.module.css');
    for (const cls of ['iconBtn', 'mobileSearchBtn']) {
      const block = shell.match(new RegExp(`\\.${cls}\\s*\\{[^}]*\\}`))[0];
      expect(block).toMatch(/width:\s*44px/);
      expect(block).toMatch(/height:\s*44px/);
    }
    expect(read('src/components/admin/AdminBell.module.css').match(/\.btn\s*\{[^}]*\}/)[0]).toMatch(/height:\s*44px/);
    const jsx = read('src/components/admin/AdminShell.jsx');
    expect(jsx).toMatch(/aria-pressed=\{soundEnabled\}/);
    expect(jsx).toMatch(/soundEnabled \? \(\s*<Volume2/);
    expect(jsx).toMatch(/<VolumeX/);
  });
});
