import { expect } from '@playwright/test';

/**
 * E2E Test Helpers for Playwright
 */

// 1x1 pixel valid JPEG buffer for receipt uploads
export const DUMMY_RECEIPT_BUFFER = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64'
);

/**
 * Log into the application via the testing-only endpoint.
 * Sets the refresh cookie in the Playwright browser context, then reloads/navigates.
 */
export async function loginAs(page, email = 'customer@wex.sd') {
  const response = await page.request.post('/api/v1/auth/testing-login', {
    data: { email },
  });
  if (!response.ok()) {
    throw new Error(`Testing login failed for ${email}: ${response.status()} ${await response.text()}`);
  }
}

export const CUSTOMER_EMAIL = 'customer@wex.sd';
export const ADMIN_EMAIL = 'admin@wextechnology.com';
export const VALID_PHONE = '0912345678';

/** Open the catalog, open the first product and add it to the cart from the product page bar. */
export async function addFirstProductToCart(page) {
  await page.goto('/products');
  const buyable = page.locator('article').filter({ has: page.getByRole('button', { name: /^أضف إلى السلة/ }) });
  const firstProduct = buyable.locator('a[href^="/products/"]:not([aria-hidden])').first();
  await expect(firstProduct).toBeVisible({ timeout: 15000 });
  await firstProduct.click();
  await page.waitForURL(/\/products\/[^/]+$/);
  const addButton = page.getByTestId('pdp-cta');
  await expect(addButton).toBeEnabled({ timeout: 15000 });
  await addButton.click();
  await expect(page.getByRole('status').filter({ hasText: 'أُضيف إلى السلة' }).first()).toBeVisible();
}

/** The submit button of the checkout wizard (one for every viewport, it carries form="checkout-step-form"). */
export function checkoutSubmit(page) {
  return page.locator('button[form="checkout-step-form"]');
}

/** Open /checkout as the signed-in customer and wait until the contact step (step 1) shows the account. */
export async function openCheckoutStep1(page) {
  await page.goto('/checkout?step=1');
  await expect(page.getByRole('heading', { level: 2, name: 'التواصل', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(CUSTOMER_EMAIL).first()).toBeVisible({ timeout: 15000 });
}

/** Fill the phone on step 1 and continue to step 2 (pickup or delivery). */
export async function continueToStep2(page) {
  await page.getByLabel('رقم الهاتف').fill(VALID_PHONE);
  await checkoutSubmit(page).click();
  await expect(page.getByRole('heading', { level: 2, name: 'طريقة الاستلام', exact: true })).toBeVisible();
}
