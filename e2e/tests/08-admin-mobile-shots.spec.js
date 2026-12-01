// Admin screens captured for UX review at whatever viewport the project uses (360 and 1280).
// Each screen must also render its page heading and no error page, so a capture of a broken page fails.
import { test, expect } from '@playwright/test';
import { loginAs, ADMIN_EMAIL } from './helpers.js';

const pages = [
  ['dashboard', '/admin', 'لوحة المؤشرات والعمليات'],
  ['products', '/admin/products', 'إدارة المنتجات والأجهزة'],
  ['product-new', '/admin/products/new', 'إضافة جهاز جديد'],
  ['orders', '/admin/orders', 'إدارة طلبات الشراء'],
  ['settings', '/admin/settings', 'إعدادات المتجر والعمليات'],
  ['payment-accounts', '/admin/payment-accounts', 'إدارة حسابات الدفع البنكي'],
  ['shipping', '/admin/shipping-zones', 'مناطق ورسوم التوصيل'],
];

test('capture admin screens', async ({ page }) => {
  test.setTimeout(180000);
  const width = page.viewportSize().width;
  await loginAs(page, ADMIN_EMAIL);

  for (const [name, path, heading] of pages) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('الصفحة غير موجودة')).toHaveCount(0);
    await page.screenshot({ path: `test-results/admin-${width}-${name}.png`, fullPage: true });
  }

  // The product form's specs section sits near the bottom: pick a category, jump to it, shoot it.
  await page.goto('/admin/products/new');
  await page.getByRole('radiogroup', { name: 'الفئة', exact: true }).getByRole('radio', { name: 'حواسيب' }).click();
  await expect(page.getByRole('radiogroup', { name: 'حجم الرام', exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole('navigation', { name: 'أقسام النموذج' }).getByRole('link', { name: 'المواصفات' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'المواصفات', exact: true })).toBeInViewport();
  await page.screenshot({ path: `test-results/admin-${width}-specs.png`, fullPage: true });
});
