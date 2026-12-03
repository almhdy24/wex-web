/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import AdminPromotionFormPage from '../pages/admin/AdminPromotionFormPage';
import PromoPreview from '../pages/admin/promotions/PromoPreview';
import EndPicker from '../pages/admin/promotions/EndPicker';
import { previewPromoFrom, EMPTY_PROMO } from '../pages/admin/promotions/promoLogic';

const css = (p) => readFileSync(resolve(__dirname, '../..', p), 'utf8');
const rule = (src, sel) => (src.match(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{[^}]*\\}`)) || [''])[0];
const toast = { success() {}, error() {}, apiError() {} };

describe('promotion editor screen', () => {
  const html = renderToStaticMarkup(
    <AuthContext.Provider value={{ user: { role: 'admin' } }}>
      <ToastContext.Provider value={toast}>
        <MemoryRouter><AdminPromotionFormPage /></MemoryRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
  it('marks required fields and shows the API counters (title 40, subtitle 90)', () => {
    expect(html).toContain('0/40');
    expect(html).toContain('0/90');
    expect(html).toMatch(/العنوان<span[^>]*> \*<\/span>/);
  });
  it('has one preview with a phone/desktop toggle and placeholders, no fixed 343/1200 blocks', () => {
    expect(html).toContain('جوال');
    expect(html).toContain('سطح المكتب');
    expect(html).toContain('عنوان العرض يظهر هنا');
    expect(html).not.toContain('343 بكسل');
    expect(html).not.toContain('1200 بكسل)');
  });
  it('has the quick end options, a date-time end picker and the two bar buttons', () => {
    ['بدون نهاية', '7 أيام', '30 يومًا'].forEach((t) => expect(html).toContain(t));
    expect(html).toContain('datetime-local');
    expect(html).toContain('حفظ العرض');
    expect(html).toContain('إلغاء');
  });
  it('the start field is filled (defaults to now)', () => {
    expect(html).toMatch(/id="promo-start"[^>]*value="\d{4}-\d{2}-\d{2}T\d{2}:\d{2}"/);
  });
});

describe('preview and end picker', () => {
  it('the mini preview can collapse and is sticky', () => {
    const out = renderToStaticMarkup(<PromoPreview promo={previewPromoFrom(EMPTY_PROMO, null)} placement="home_hero" />);
    expect(out).toContain('aria-expanded="true"');
    expect(rule(css('src/pages/admin/promotions/PromoPreview.module.css'), '.preview')).toContain('position: sticky');
  });
  it('shows an inline Arabic error under the end picker', () => {
    const out = renderToStaticMarkup(<EndPicker start="2026-12-02T10:00" end="2026-12-01T10:00" onStart={() => {}} onEnd={() => {}} endError="تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية" />);
    expect(out).toContain('role="alert"');
    expect(out).toContain('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية');
  });
});

describe('editor CSS contract', () => {
  const sheet = css('src/pages/admin/AdminPromotions.module.css');
  it('the page clears the action bar through the shared --admin-content-bottom', () => {
    expect(rule(sheet, '.formPage')).toContain('--admin-content-bottom');
  });
  it('the bar is full width inside the safe area with equal 48px buttons and centred labels', () => {
    const bar = rule(sheet, '.bar');
    expect(bar).toContain('position: fixed');
    expect(bar).toContain('inset-inline: 0');
    expect(bar).toContain('--admin-bar-safe');
    expect(bar).toContain('safe-area-inset');
    const btn = rule(sheet, '.barBtn');
    expect(btn).toMatch(/block-size: 48px/);
    expect(btn).toContain('align-items: center');
    expect(btn).toContain('justify-content: center');
  });
  it('the back button and every .btn centre their label', () => {
    expect(rule(sheet, '.btn')).toContain('align-items: center');
    expect(rule(sheet, '.btn')).toContain('justify-content: center');
  });
  it('grid/flex children can shrink so nothing is clipped at 360px', () => {
    ['.field', '.section', '.row2', '.page', '.stack'].forEach((sel) => expect(rule(sheet, sel)).toContain('min-inline-size: 0'));
    expect(sheet).toContain('minmax(0, 1fr)');
  });
  it('counters sit in the label row at the logical end, not on the screen edge', () => {
    expect(rule(sheet, '.labelRow')).toContain('justify-content: space-between');
    expect(sheet).not.toMatch(/\.count[^}]*text-align:\s*(left|right)/);
  });
});
