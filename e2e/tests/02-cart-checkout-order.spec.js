import { test, expect } from '@playwright/test';
import {
  loginAs,
  DUMMY_RECEIPT_BUFFER,
  CUSTOMER_EMAIL,
  addFirstProductToCart,
  checkoutSubmit,
  openCheckoutStep1,
  continueToStep2,
} from './helpers.js';

test.describe('02: Cart, Checkout & Order Lifecycle (FEAT-005 - FEAT-013)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, CUSTOMER_EMAIL);
  });

  test('FEAT-005 to FEAT-013: cart, three-step checkout (delivery), order page and receipt upload', async ({ page }) => {
    await addFirstProductToCart(page);

    await page.goto('/cart');
    const cartContinue = page.getByRole('button', { name: /^متابعة/ });
    await expect(cartContinue).toBeVisible();
    await page.screenshot({ path: `test-results/feat-005-cart-${page.viewportSize().width}.png` });
    await cartContinue.click();
    await page.waitForURL(/\/checkout/);

    // A saved number can take this account straight to pickup. Exercise editing it too.
    const heading = page.locator('#checkout-step-heading');
    await expect(heading).toBeVisible();
    if ((await heading.textContent()) === 'طريقة الاستلام') {
      await page.getByRole('button', { name: 'تعديل', exact: true }).click();
    }
    // Step 1: contact
    await expect(page.getByRole('heading', { level: 2, name: 'التواصل', exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(CUSTOMER_EMAIL).first()).toBeVisible({ timeout: 15000 });
    await continueToStep2(page);

    // Step 2: pickup or delivery, delivery needs a zone and an address
    const pickup = page.getByRole('radio', { name: /الاستلام من المحل/ });
    const delivery = page.getByRole('radio', { name: /التوصيل/ });
    await expect(pickup).toBeChecked();
    await delivery.check();
    await expect(delivery).toBeChecked();

    const zone = page.getByLabel('المنطقة', { exact: true });
    await expect(zone).toBeVisible();
    await expect(zone.locator('option').nth(1)).toBeAttached();
    const zoneOptions = await zone.locator('option').allTextContents();
    expect(zoneOptions.length).toBeGreaterThan(1);
    expect(zoneOptions[1], 'zone option shows the zone name, not only a price').not.toMatch(/^[\s-]*[\d,]+\s*ج\.س$/);
    await zone.selectOption({ index: 1 });
    await page.getByLabel('العنوان بالتفصيل').fill('حي الملازمين، شارع الموردة');
    await page.screenshot({ path: `test-results/feat-006-checkout-${page.viewportSize().width}.png` });
    await checkoutSubmit(page).click();

    // Step 3: review and confirm
    await expect(page.getByRole('heading', { level: 2, name: 'الدفع بالتحويل البنكي' })).toBeVisible();
    await expect(page.getByText('التوصيل: ', { exact: false }).first()).toBeVisible();
    const confirm = checkoutSubmit(page);
    await expect(confirm).toHaveText('تأكيد الطلب');
    await expect(confirm).toBeEnabled();
    await confirm.click();

    // Order page
    await page.waitForURL(/\/orders\/WEX-/, { timeout: 20000 });
    const title = page.getByRole('heading', { level: 1, name: /WEX-\d{6}-[A-Z0-9]+/ });
    await expect(title).toBeVisible();
    await expect(page.getByText(/^\d{2}:\d{2}:\d{2}$/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'إشعار التحويل', exact: true })).toBeVisible();

    // Receipt upload: pick the file, preview appears, send, order moves to review
    await page.locator('input[type="file"]:not([capture])').setInputFiles({
      name: 'receipt.jpg',
      mimeType: 'image/jpeg',
      buffer: DUMMY_RECEIPT_BUFFER,
    });
    await expect(page.getByRole('img', { name: 'صورة إشعار التحويل', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'إرسال الإشعار', exact: true }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'إشعار التحويل قيد المراجعة' })).toBeVisible({ timeout: 15000 });

    await page.screenshot({ path: `test-results/feat-008-order-detail-${page.viewportSize().width}.png` });
  });

  test('FEAT-006: pickup order skips the zone and address fields', async ({ page }) => {
    await addFirstProductToCart(page);
    await openCheckoutStep1(page);
    await continueToStep2(page);

    await expect(page.getByRole('radio', { name: /الاستلام من المحل/ })).toBeChecked();
    await expect(page.getByLabel('المنطقة', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('العنوان بالتفصيل')).toHaveCount(0);
    await expect(page.getByText('العنوان:', { exact: true })).toBeVisible();
    await checkoutSubmit(page).click();
    await expect(page.getByRole('heading', { level: 2, name: 'الدفع بالتحويل البنكي' })).toBeVisible();
    await expect(page.locator('dd').filter({ hasText: 'الاستلام من المحل' })).toBeVisible();
  });

  test('FEAT-006: an invalid phone blocks step 1 with an Arabic error', async ({ page }) => {
    await addFirstProductToCart(page);
    await openCheckoutStep1(page);
    await page.getByLabel('رقم الهاتف').fill('123');
    await checkoutSubmit(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'رقم الهاتف غير صحيح' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'التواصل', exact: true })).toBeVisible();
  });
});
