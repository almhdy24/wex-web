// Round C.6 D: the store discount is one rule everywhere (server formula mirrored), one name, "3%" never "%3".
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import DiscountLabel from '../components/store/DiscountLabel';
import { appDiscountAmount, roundGrid } from '../utils/shopSettings';
import { HAVE_CONTRACTS, loadContract } from './helpers/contract';

const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

// PHP reference (PricingService::calculateOrderTotals + PriceService::roundGrid), transcribed with intdiv = floor.
const phpDiscount = (sub, pct, step) => {
  if (!(pct > 0 && sub > 0)) return 0;
  const grid = (a, s) => (a <= 0 ? 0 : s === 1 ? a : Math.floor((2 * a + s) / (2 * s)) * s);
  const after = Math.min(sub, grid(Math.floor((sub * (100 - Math.min(100, pct))) / 100), Math.max(1, step)));
  return sub - after;
};

describe('discount amount equals the server rule', () => {
  it('matches the PHP formula for many subtotals, percents and grid steps', () => {
    for (const step of [1, 50, 500, 1000]) {
      for (const pct of [0, 3, 5, 10, 50]) {
        for (const sub of [0, 1, 999, 48750, 487500, 1234567, 3999000]) {
          expect(appDiscountAmount(sub, { app_discount_percent: pct, price_rounding_step: step }), `${sub}/${pct}/${step}`).toBe(phpDiscount(sub, pct, step));
        }
      }
    }
  });
  it('the old client rule (plain rounding) differed from the server on the grid', () => {
    const old = Math.round(487500 * 3 / 100);
    expect(old).toBe(14625);
    expect(appDiscountAmount(487500, { app_discount_percent: 3, price_rounding_step: 500 })).toBe(14500); // server: 487500 - 473000
  });
  it('roundGrid is half-up on the step and never negative', () => {
    expect(roundGrid(472875, 500)).toBe(473000);
    expect(roundGrid(-5, 500)).toBe(0);
    expect(roundGrid(7, 1)).toBe(7);
  });
});

describe('one name, one format', () => {
  it('"خصم المتجر 3%" with the percent isolated left to right', () => {
    const html = renderToStaticMarkup(<DiscountLabel percent={3} />);
    expect(html).toBe('خصم المتجر <bdi dir="ltr">3%</bdi>');
    expect(renderToStaticMarkup(<DiscountLabel percent={0} />)).toBe('خصم المتجر');
  });
  it('no customer or admin screen still calls it the app discount, and no label hard-codes (3%)', () => {
    const files = ['pages/store/CartPage.jsx', 'components/desktop/CartDrawer.jsx', 'components/store/CheckoutSummary.jsx', 'pages/store/OrderDetailPage.jsx', 'utils/orderShare.js', 'pages/admin/AdminOrderDetailPage.jsx', 'content/ar.js', 'content/admin.ar.js'];
    files.forEach((f) => { expect(read(f), f).not.toMatch(/خصم التطبيق|\(\{[a-zA-Z.]+\}%\)|\(\d+%\)/); });
  });
  it('cart, drawer and checkout estimate all call the same appDiscountAmount', () => {
    ['pages/store/CartPage.jsx', 'components/desktop/CartDrawer.jsx', 'pages/store/CheckoutPage.jsx'].forEach((f) => expect(read(f), f).toContain('appDiscountAmount('));
  });
});

describe('cart item layout at 320px', () => {
  const css = read('pages/store/CartPage.module.css');
  const block = (sel) => { const i = css.indexOf(`${sel} {`); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };
  it('bottom row wraps and both stepper buttons share one look and one disabled state', () => {
    expect(block('.itemBottomRow')).toMatch(/flex-wrap:\s*wrap/);
    expect(block('.stepperMinusBtn')).toMatch(/background:\s*var\(--wex-white\)/);
    expect(block('.stepperPlusBtn')).toMatch(/background:\s*var\(--wex-white\)/);
    expect(css).toMatch(/\.stepperMinusBtn:disabled,\s*\.stepperPlusBtn:disabled\s*\{[^}]*color:\s*var\(--wex-disabled\)/s);
    expect(css).not.toMatch(/stepper(Minus|Plus)Btn:disabled[^}]*opacity/s);
  });
});

describe('the grid the discount needs comes from the API', () => {
  it.skipIf(!HAVE_CONTRACTS)('GET /shop exposes price_rounding_step (contract) and the web reads it', () => {
    expect(loadContract('shop').properties.price_rounding_step.type).toBe('integer');
    expect(read('utils/shopSettings.js')).toContain('price_rounding_step');
  });
});
