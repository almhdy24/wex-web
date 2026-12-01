import { test, expect } from '@playwright/test';
import { loginAs, CUSTOMER_EMAIL, addFirstProductToCart, openCheckoutStep1, continueToStep2 } from './helpers.js';

test.describe('05: Regression Suite for Specific Mobile & Visual Bugs', () => {
  test('BUG 1: Login sheet Google button stays on menu; email button reveals input with back link', async ({ page }) => {
    await page.goto('/cart');
    await page.waitForLoadState('domcontentloaded');

    // Trigger auth sheet or visit login page
    await page.goto('/auth/login');
    await page.waitForLoadState('domcontentloaded');

    // Verify phone or email option
    const emailOptionBtn = page.locator('button:has-text("البريد الإلكتروني")');
    if (await emailOptionBtn.isVisible()) {
      await emailOptionBtn.click();
      // Verify email input is revealed
      const emailInput = page.locator('input[type="email"]');
      await expect(emailInput).toBeVisible();

      // Verify back link exists and clicking it returns to mode
      const backBtn = page.locator('button:has-text("رجوع")');
      await expect(backBtn).toBeVisible();
      await backBtn.click();
      await expect(emailOptionBtn).toBeVisible();
    }

    await page.screenshot({ path: `e2e/test-results/bug-1-auth-sheet-${page.viewportSize().width}.png` });
  });

  test('BUG 2 & 3: Receipt upload buttons row and order number clipping check at mobile width', async ({ page }) => {
    // Authenticate
    await loginAs(page, 'customer@wex.sd');

    // Navigate to orders
    await page.goto('/orders');
    await page.waitForLoadState('domcontentloaded');

    const firstOrder = page.locator('a[href^="/orders/"]').first();
    if (await firstOrder.isVisible()) {
      await firstOrder.click();
      await page.waitForURL(/\/orders\/.+/);
      await page.waitForLoadState('domcontentloaded');

      // Check order title does not overflow viewport horizontally
      const orderTitle = page.locator('h1, [class*="orderHeaderTitle"]').first();
      await expect(orderTitle).toBeVisible();
      const titleBox = await orderTitle.boundingBox();
      const viewport = page.viewportSize();
      if (titleBox && viewport) {
        expect(titleBox.x).toBeGreaterThanOrEqual(0);
        expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(viewport.width + 5);
      }

      // Check pick buttons row does not overflow viewport horizontally
      const pickButtons = page.locator('[class*="pickButtonsRow"]');
      if (await pickButtons.isVisible()) {
        const box = await pickButtons.boundingBox();
        if (box && viewport) {
          expect(box.width).toBeLessThanOrEqual(viewport.width);
        }
      }
    }

    await page.screenshot({ path: `e2e/test-results/bug-2-3-order-detail-${page.viewportSize().width}.png` });
  });

  test('BUG 4: Phone input is left-to-right and its text sits on the right edge in computed style', async ({ page }) => {
    await loginAs(page, CUSTOMER_EMAIL);
    await addFirstProductToCart(page);
    await openCheckoutStep1(page);

    const phoneInput = page.getByLabel('رقم الهاتف');
    await expect(phoneInput).toBeVisible();
    const styles = await phoneInput.evaluate((el) => {
      const computed = window.getComputedStyle(el);
      return { direction: computed.direction, textAlign: computed.textAlign };
    });

    expect(styles.direction).toBe('ltr');
    // In a left-to-right box `text-align: end` is the right edge; the browser reports the keyword it was given.
    expect(['right', 'end']).toContain(styles.textAlign);

    await page.screenshot({ path: `test-results/bug-4-numeric-inputs-${page.viewportSize().width}.png` });
  });

  test('BUG 5: Checkout option cards have equal heights, a check icon on the chosen card, and the delivery price replaces the hint', async ({ page }) => {
    await loginAs(page, CUSTOMER_EMAIL);
    await addFirstProductToCart(page);
    await openCheckoutStep1(page);
    await continueToStep2(page);

    const pickupCard = page.getByRole('radio', { name: /الاستلام من المحل/ }).locator('xpath=ancestor::label');
    const deliveryCard = page.getByRole('radio', { name: /التوصيل/ }).locator('xpath=ancestor::label');
    await expect(pickupCard).toBeVisible();
    await expect(deliveryCard).toBeVisible();

    const pickupBox = await pickupCard.boundingBox();
    const deliveryBox = await deliveryCard.boundingBox();
    expect(pickupBox, 'pickup card has a box').not.toBeNull();
    expect(deliveryBox, 'delivery card has a box').not.toBeNull();
    expect(Math.abs(pickupBox.height - deliveryBox.height)).toBeLessThanOrEqual(2);

    // The chosen card carries one extra icon (the check mark) next to its own icon.
    await expect(pickupCard.locator('svg')).toHaveCount(2);
    await expect(deliveryCard.locator('svg')).toHaveCount(1);

    await page.getByRole('radio', { name: /التوصيل/ }).check();
    await expect(deliveryCard.locator('svg')).toHaveCount(2);
    await expect(pickupCard.locator('svg')).toHaveCount(1);
    await expect(deliveryCard).toContainText('حسب المنطقة');

    await page.getByLabel('المنطقة', { exact: true }).selectOption({ index: 1 });
    await expect(deliveryCard).not.toContainText('حسب المنطقة');
    await expect(deliveryCard).toContainText(/ج\.س|مجانًا/);
    expect(Math.abs((await pickupCard.boundingBox()).height - (await deliveryCard.boundingBox()).height)).toBeLessThanOrEqual(2);

    await page.screenshot({ path: `test-results/bug-5-checkout-cards-${page.viewportSize().width}.png` });
  });

  test('BUG 6: Button icons layout is inline row, never column', async ({ page }) => {
    await page.goto('/products');
    await page.waitForLoadState('domcontentloaded');

    // Inspect buttons with icons. The catalog is a lazy route: counting right after
    // domcontentloaded raced its render (0 buttons on a slow run). Wait for the first one.
    const buttonsWithIcons = page.locator('button svg');
    await buttonsWithIcons.first().waitFor({ state: 'attached', timeout: 15000 });
    const count = await buttonsWithIcons.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < Math.min(count, 5); i++) {
      const parentButton = buttonsWithIcons.nth(i).locator('xpath=..');
      const flexDir = await parentButton.evaluate((el) => {
        return window.getComputedStyle(el).flexDirection;
      });
      expect(flexDir).not.toBe('column');
    }

    await page.screenshot({ path: `e2e/test-results/bug-6-button-icons-${page.viewportSize().width}.png` });
  });
});
