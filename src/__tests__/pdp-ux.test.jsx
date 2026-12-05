// @vitest-environment jsdom
// Round C.6 C: product page UX contracts (rendered markup + CSS), checked without a browser.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ProductDetailPage from '../pages/store/ProductDetailPage';
import PhotosSection from '../pages/admin/productForm/PhotosSection';
import ProductGallery from '../components/products/ProductGallery';
import { specSummary } from '../utils/specSummary';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CompareContext } from '../context/CompareContext';

const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const css = read('pages/store/ProductDetailPage.module.css');
const block = (sel) => { const i = css.indexOf(`${sel} {`); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };

const base = { id: 1, slug: 'hp', name: 'HP EliteBook L14', brand: { name: 'HP' }, price_sdg: 487500, condition: 'used_imported', condition_grade: 'A', type: 'laptop', stock_quantity: 5, stock_status: 'in_stock', specs: { 'الموديل': 'L14', 'المعالج': 'Core i5 · الجيل 8 · 8350U', 'الرام': '16 GB DDR4', 'التخزين': '256 GB SSD' } };
const acc = (id) => ({ id, slug: `acc-${id}`, name: `ماوس ${id}`, price_sdg: 10000, stock_quantity: 3, type: 'accessory', images: [] });

function render(product = base, config = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <AuthContext.Provider value={{ user: null, isAuthenticated: false }}>
        <CartContext.Provider value={{ addItem: () => {} }}>
          <ToastContext.Provider value={{ success: () => {}, error: () => {}, info: () => {}, apiError: () => {} }}>
            <FavoritesContext.Provider value={{ isFavorite: () => false, toggleFavorite: () => {} }}>
              <CompareContext.Provider value={{ isInCompare: () => false, addToCompare: () => {}, removeFromCompare: () => {} }}>
                <ProductDetailPage initialProduct={product} initialShopInfo={{ address: 'أم درمان', whatsapp: '249912345678', ...config }} initialShippingZones={[]} initialLoading={false} initialRelated={[]} />
              </CompareContext.Provider>
            </FavoritesContext.Provider>
          </ToastContext.Provider>
        </CartContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('line under the title', () => {
  it('is processor, RAM and storage from the specs, never the model or the name', () => {
    expect(specSummary(base)).toBe('Core i5 · 16 GB DDR4 · 256 GB SSD');
    expect(specSummary({ specs: { 'الذاكرة': '8 GB' } })).toBe('8 GB');
    expect(specSummary({})).toBe('');
    const html = render();
    expect(html).toContain('Core i5 · 16 GB DDR4 · 256 GB SSD');
    expect(html).not.toMatch(/class="[^"]*summary[^"]*"[^>]*>[^<]*L14/);
  });
});

describe('condition is shown once', () => {
  it('the chip is an anchor to the condition card, the card is rendered', () => {
    const html = render();
    expect(html).toMatch(/<a[^>]*href="#pdp-condition"/);
    expect(html.match(/id="pdp-condition"/g)).toHaveLength(1);
  });
});

describe('action row', () => {
  it('compare and share share a two-column grid; the price alert is a lighter full-width row; nothing is nowrap', () => {
    expect(block('.chipRow')).toMatch(/grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(block('.alertLight')).toMatch(/grid-column:\s*1\s*\/\s*-1/);
    expect(block('.alertLight')).toMatch(/background:\s*transparent/);
    expect(block('.chipBtn')).not.toMatch(/white-space:\s*nowrap/);
    expect(block('.chipBtn')).toMatch(/min-block-size:\s*44px/);
  });
});

describe('compatible accessories', () => {
  it('one item is a full-width card, several are a carousel with a peek', () => {
    const one = render({ ...base, accessories: [acc(1)] });
    expect(one).toMatch(/class="[^"]*rowSingle/);
    expect(one).not.toMatch(/class="[^"]*rowCard/);
    const many = render({ ...base, accessories: [acc(1), acc(2), acc(3)] });
    expect(many.match(/rowCard/g).length).toBeGreaterThanOrEqual(3);
    expect(block('.rowCard')).toMatch(/flex:\s*0 0 min\(220px,\s*62%\)/);
  });
  it('the add-to-cart button is outside the photo container; the photo area is neutral white contain', () => {
    const html = render({ ...base, accessories: [acc(1)] });
    const card = html.slice(html.indexOf('<article'));
    const imgEnd = card.indexOf('</div>', card.indexOf('imageContainer'));
    const btn = card.search(/aria-label="[^"]*أضف إلى السلة[^"]*"/);
    expect(btn).toBeGreaterThan(card.indexOf('imageContainer'));
    const cssCard = read('components/products/ProductCard.module.css');
    expect(cssCard).toMatch(/\.imageContainer\s*\{[^}]*background:\s*var\(--wex-white\)/s);
    expect(cssCard).toMatch(/\.image\s*\{[^}]*object-fit:\s*contain/s);
    expect(imgEnd).toBeGreaterThan(0);
  });
});

describe('no photo', () => {
  it('a compact placeholder strip with a text, not a 4:3 empty box', () => {
    const html = renderToStaticMarkup(<ProductGallery images={[]} name="x" type="laptop" />);
    expect(html).toMatch(/stageEmpty/);
    expect(html).toContain('لا توجد صورة لهذا الجهاز بعد');
    expect(read('components/products/ProductGallery.module.css')).toMatch(/\.stageEmpty\s*\{[^}]*block-size:\s*96px/s);
  });
  it('admin sees a warning when a published product has no photo, and not when it has one or is a draft', () => {
    const props = { actions: {}, onWarn() {}, onFilesAdded() {} };
    expect(renderToStaticMarkup(<PhotosSection {...props} images={[]} published />)).toContain('no-photo-warning');
    expect(renderToStaticMarkup(<PhotosSection {...props} images={[]} published={false} />)).not.toContain('no-photo-warning');
    expect(renderToStaticMarkup(<PhotosSection {...props} images={[{ key: 'a', url: 'u', status: 'ready' }]} published />)).not.toContain('no-photo-warning');
  });
});

describe('ask on WhatsApp', () => {
  it('has an accessible name, a short visible hint, and a prefilled message with the product name and link', () => {
    const html = render();
    expect(html).toMatch(/data-testid="pdp-ask"/);
    expect(html).toContain('aria-label="استفسر عبر واتساب"');
    expect(html).toContain('اسأل');
    const href = decodeURIComponent(html.match(/href="(https:\/\/wa\.me[^"]+)"/)?.[1].replace(/&amp;/g, '&') || '');
    expect(href).toContain('HP EliteBook L14');
    expect(href).toContain('/products/hp');
  });
});
