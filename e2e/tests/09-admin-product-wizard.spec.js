// Product form (single page, five sections): invalid data produces field-level Arabic errors
// (never the raw English "Validation failed"), and a valid laptop publishes with schema-driven specs.
import { test, expect } from '@playwright/test';
import { loginAs, ADMIN_EMAIL } from './helpers.js';

const publishButton = (page) => page.getByRole('button', { name: 'نشر', exact: true });
const group = (page, label) => page.getByRole('radiogroup', { name: label, exact: true });

test.describe('09: Admin product form', () => {
  test('invalid publish shows Arabic field errors and the review-red-fields panel', async ({ page }) => {
    await loginAs(page, ADMIN_EMAIL);
    await page.goto('/admin/products/new?type=laptop');
    await expect(page.getByRole('heading', { level: 1, name: 'إضافة جهاز جديد' })).toBeVisible();
    // the schema-driven required specs are on screen before publishing
    await expect(group(page, 'حجم الرام')).toBeVisible({ timeout: 15000 });

    await publishButton(page).click();

    const bar = page.getByRole('region', { name: 'إجراءات الحفظ' });
    await expect(bar.getByRole('alert')).toContainText('راجع الحقول المحددة بالأحمر');
    await expect(page.getByRole('alert').filter({ hasText: 'اسم الجهاز مطلوب' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'أدخل السعر' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'هذا الحقل مطلوب' }).first()).toBeVisible();
    await expect(page.getByText(/Validation failed/i)).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin\/products\/new/);
  });

  test('category-first flow publishes a laptop with schema-driven specs, then archives it', async ({ page }) => {
    await loginAs(page, ADMIN_EMAIL);
    await page.goto('/admin/products/new');
    await expect(page.getByRole('heading', { level: 1, name: 'إضافة جهاز جديد' })).toBeVisible();

    // 1. type
    await group(page, 'الفئة').getByRole('radio', { name: 'حواسيب' }).click();
    await expect(group(page, 'حجم الرام')).toBeVisible({ timeout: 15000 });

    // 2. basics
    const name = `HP ProBook E2E ${Date.now()}`;
    await page.locator('#f-name').fill(name);
    await page.locator('#f-spec_data-model').fill('ProBook 440 G7');
    await page.locator('#f-price_aed').fill('1500');

    // 4. specs (required for laptops)
    await page.getByRole('button', { name: /^المعالج/ }).click();
    await page.getByRole('dialog').getByRole('option', { name: 'Core i5', exact: true }).click();
    await group(page, 'حجم الرام').getByRole('radio', { name: '8 GB', exact: true }).click();
    await group(page, 'سعة التخزين').getByRole('radio', { name: '256 GB', exact: true }).click();
    // storage type is a multi-choice chip group (aria-pressed buttons), not a radio group
    const ssd = page.getByRole('group', { name: 'نوع التخزين', exact: true }).getByRole('button', { name: 'SSD (SATA)', exact: true });
    await ssd.click();
    await expect(ssd).toHaveAttribute('aria-pressed', 'true');
    await group(page, 'حجم الشاشة').getByRole('radio', { name: '14 بوصة', exact: true }).click();
    await group(page, 'بطاقة الرسوميات').getByRole('radio', { name: 'مدمج', exact: true }).click();

    await publishButton(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'نُشر الجهاز' }).first()).toBeVisible({ timeout: 15000 });
    await page.waitForURL(/\/admin\/products$/, { timeout: 15000 });
    await expect(page.getByText(/Validation failed/i)).toHaveCount(0);

    // Clean up: the product has stock 1 and would otherwise be the newest item that later storefront
    // specs buy or open. Archive it (soft delete, hidden from the store) from the filtered list.
    await page.goto(`/admin/products?q=${encodeURIComponent(name)}`);
    const deleteButton = page.getByRole('button', { name: 'حذف الجهاز' });
    await expect(deleteButton).toHaveCount(1, { timeout: 15000 });
    await deleteButton.click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'أرشفة', exact: true }).click();
    await expect(deleteButton).toHaveCount(0, { timeout: 15000 });
  });
});
