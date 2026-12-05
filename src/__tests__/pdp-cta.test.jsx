import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ProductDetailPage from '../pages/store/ProductDetailPage';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CompareContext } from '../context/CompareContext';

const css = fs.readFileSync(path.resolve(__dirname, '../pages/store/ProductDetailPage.module.css'), 'utf8');
const block = (sel) => {
  const i = css.indexOf(`${sel} {`);
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
};

const product = { id: 1, slug: 'dell', name: 'Dell Latitude 7490', price_sdg: 487500, condition: 'used_imported', type: 'laptop', stock_quantity: 5, stock_status: 'in_stock', condition_notes: 'خدوش خفيفة على الغطاء', specs: { المعالج: 'Intel Core i5', الذاكرة: '8 GB', التخزين: '256 GB' } };

function render(shop = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <AuthContext.Provider value={{ user: null, isAuthenticated: false }}>
        <CartContext.Provider value={{ addItem: () => {} }}>
          <ToastContext.Provider value={{ success: () => {}, error: () => {}, info: () => {}, apiError: () => {} }}>
            <FavoritesContext.Provider value={{ isFavorite: () => false, toggleFavorite: () => {} }}>
              <CompareContext.Provider value={{ isInCompare: () => false, addToCompare: () => {}, removeFromCompare: () => {} }}>
                <ProductDetailPage initialProduct={product} initialShopInfo={{ address: 'أم درمان', whatsapp: '249912345678', ...shop }} initialShippingZones={[]} initialLoading={false} initialRelated={[]} />
              </CompareContext.Provider>
            </FavoritesContext.Provider>
          </ToastContext.Provider>
        </CartContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('product page sticky bar (owner 4.7)', () => {
  it('the CTA shows the full label product.addToCart', () => {
    const html = render();
    expect(html).toMatch(/data-testid="pdp-cta"[^>]*>.*أضف إلى السلة/);
    expect(html).toContain('aria-label="استفسر عبر واتساب"');
  });

  it('CSS never truncates the CTA label (no text-overflow ellipsis, one line, min 160px)', () => {
    for (const sel of ['.cta', '.ctaLabel']) {
      expect(block(sel), sel).not.toMatch(/text-overflow:\s*ellipsis/);
    }
    expect(block('.ctaLabel')).toMatch(/white-space:\s*nowrap/);
    expect(block('.cta')).toMatch(/min-inline-size:\s*160px/);
    expect(block('.waBtn')).toMatch(/inline-size:\s*56px/);
  });

  it('orders paused: the CTA is disabled and says so', () => {
    const html = render({ orders_enabled: false });
    expect(html).toMatch(/<button[^>]*data-testid="pdp-cta"[^>]*disabled/);
    expect(html).toContain('الطلب متوقف');
  });

  it('section order follows 4.7', () => {
    const html = render();
    const order = ['pdp-condition', 'pdp-specs', 'pdp-how', 'pdp-delivery', 'تُباع الأجهزة بالحالة'];
    const pos = order.map((k) => html.indexOf(k));
    expect(pos.every((p) => p > 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    expect(html).toContain('خدوش خفيفة على الغطاء');
    expect(html.indexOf('قارن')).toBeLessThan(html.indexOf('id="pdp-condition"'));
  });
});
