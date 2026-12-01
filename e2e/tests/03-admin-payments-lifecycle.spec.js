import { test, expect } from '@playwright/test';
import { loginAs } from './helpers.js';

test.describe('03: Admin Panel & Order Lifecycle (FEAT-014 - FEAT-017)', () => {
  test.beforeEach(async ({ page }) => {
    // Authenticate as administrator
    await loginAs(page, 'admin@wextechnology.com');
  });

  test('FEAT-014: Admin dashboard and navigation', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('domcontentloaded');

    // Verify admin layout is loaded
    await expect(page.locator('h1:has-text("لوحة")').first()).toBeVisible({ timeout: 10000 });

    await page.screenshot({ path: `test-results/feat-014-admin-dashboard-${page.viewportSize().width}.png` });
  });

  test('FEAT-015 to FEAT-017: Admin orders list & detail lifecycle', async ({ page }) => {
    await page.goto('/admin/orders');
    await page.waitForLoadState('domcontentloaded');

    // Verify orders table or list exists
    const firstOrderRow = page.locator('tbody tr, [class*="cardItem"]').filter({ hasText: /WEX-/ }).first();
    await expect(firstOrderRow).toBeVisible({ timeout: 10000 });

    // Open first order
    await firstOrderRow.click();
    await page.waitForURL(/\/admin\/orders\/.+/);
    await page.waitForLoadState('domcontentloaded');

    // The screen header is the only visible h1 (the print card h1 is hidden on screen).
    await expect(page.getByRole('heading', { level: 1, name: /WEX-\d{6}-[A-Z0-9]+/ })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'بيانات العميل والتواصل' })).toBeVisible();

    await page.screenshot({ path: `test-results/feat-016-admin-order-detail-${page.viewportSize().width}.png` });
  });
});
