/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

vi.mock('../api/client', () => ({ api: { get: vi.fn() }, apiClient: vi.fn() }));
vi.mock('../api/admin', () => ({
  adminApi: { getPromotions: vi.fn(), getPromotion: vi.fn(), updatePromotion: vi.fn(), createPromotion: vi.fn() },
}));
import { api } from '../api/client';
import { adminApi } from '../api/admin';
import { promotionsApi } from '../api/promotions';
import PromoBanner from '../components/promo/PromoBanner';
import AdminPromotionsPage from '../pages/admin/AdminPromotionsPage';
import AdminPromotionFormPage from '../pages/admin/AdminPromotionFormPage';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import { PLACEMENTS, PLATFORMS } from '../pages/admin/promotions/promoLogic';

const fixture = JSON.parse(readFileSync(resolve(__dirname, '../../docs/contracts/promotion-banner.json'), 'utf8'));
const toast = { success() {}, error() {}, apiError() {} };

/** Mirror of Flutter Promotion.fromJson (wex-app lib/data/models/promotion.dart). */
function appPromotion(j) {
  const s = (k) => (j[k] == null || String(j[k]) === '' ? null : String(j[k]));
  return {
    id: Math.round(Number(j.id ?? 0)), placement: String(j.placement ?? ''), title: String(j.title ?? ''),
    subtitle: s('subtitle'), badgeText: s('badge_text'), ctaLabel: s('cta_label'), actionType: s('action_type'),
    actionValue: s('action_value'), layout: s('layout'), theme: s('theme'), imageUrl: s('image_url'), imageAlt: s('image_alt'),
    showCountdown: j.show_countdown === true || j.show_countdown === 1,
  };
}

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

describe('one banner, two clients', () => {
  it('web asks the neutral placement for platform web and revalidates', async () => {
    api.get.mockResolvedValue(fixture);
    const list = await promotionsApi.list('home_hero');
    const [url, opts] = api.get.mock.calls[0];
    expect(url).toBe('/promotions?placement=home_hero&platform=web');
    expect(opts).toMatchObject({ cache: 'no-cache' });
    expect(list).toEqual(fixture.data);
  });

  it('web and app models show the same banner from the same JSON', async () => {
    api.get.mockResolvedValue(fixture);
    const [web] = await promotionsApi.list('home_hero');
    const app = appPromotion(fixture.data[0]);
    expect(web.placement).toBe(app.placement);
    expect(web.title).toBe(app.title);
    expect(web.image_url).toBe(app.imageUrl);
    expect(web.layout).toBe(app.layout);
    expect(web.cta_label).toBe(app.ctaLabel);
    render(<PromoBanner promo={web} href="/x" />);
    expect(screen.getByText(app.title)).toBeTruthy();
    expect(document.querySelector('img').getAttribute('src')).toContain('hero-11.webp');
  });

  it('every key the Flutter model reads is in the shared fixture (when the app repo is next to this one)', () => {
    const p = join(homedir(), 'projects/wex-app/lib/data/models/promotion.dart');
    if (!existsSync(p)) return;
    const src = readFileSync(p, 'utf8');
    const keys = new Set([...src.matchAll(/(?:j\[|\bs\()'([a-z_]+)'/g)].map((m) => m[1]));
    expect(keys.size).toBeGreaterThan(8);
    keys.forEach((k) => expect(Object.keys(fixture.data[0])).toContain(k));
  });
});

describe('placement and platform options', () => {
  it('placements are the four neutral names with neutral labels', () => {
    expect(PLACEMENTS.map((p) => p.value)).toEqual(['home_hero', 'home_strip', 'store_inline', 'cart_promo']);
    PLACEMENTS.forEach((p) => {
      expect(p.label).not.toMatch(/تطبيق|الموقع|web|app/i);
    });
    expect(PLATFORMS.map((p) => p.value)).toEqual(['all', 'app', 'web']);
  });
});

function walk(dir, out = []) {
  readdirSync(dir).forEach((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx?|css|json)$/.test(f)) out.push(p);
  });
  return out;
}

describe('legacy client placement names', () => {
  it('no legacy web-prefixed placement names left under src (the API keeps them only as aliases, see wex-api docs/BANNER-SOURCE.md)', () => {
    const re = new RegExp(['web', '(hero|strip|inline)'].join('_'));
    const hits = walk(resolve(__dirname, '..')).filter((f) => re.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});

const vis = (o) => ({ visible: false, reason: null, reason_ar: null, platforms: ['app', 'web'], shown_in: [], label_ar: 'يظهر في: التطبيق والموقع', ...o });
const row = (id, extra) => ({
  id, title: `بنر ${id}`, placement: 'home_hero', platform: 'all', is_active: true, status: 'نشط', views: 0, clicks: 0, ctr: 0,
  priority: 0, layout: 'text', ...extra,
});

function mountList(items) {
  adminApi.getPromotions.mockResolvedValue({ data: items });
  return render(
    <AuthContext.Provider value={{ user: { role: 'admin' } }}>
      <ToastContext.Provider value={toast}><MemoryRouter><AdminPromotionsPage /></MemoryRouter></ToastContext.Provider>
    </AuthContext.Provider>
  );
}

describe('admin list: visibility', () => {
  it.each([
    ['inactive', 'متوقف: فعّل البنر ليظهر'],
    ['not_started', 'لم يبدأ بعد'],
    ['expired', 'انتهت مدته'],
    ['wrong_platform', 'منصة أخرى'],
    ['no_image', 'يحتاج صورة'],
  ])('hidden reason %s shows reason_ar', async (reason, ar) => {
    mountList([row(1, { visibility: vis({ reason, reason_ar: ar }) })]);
    expect(await screen.findByText(ar)).toBeTruthy();
  });

  it.each([
    ['all', 'يظهر في: التطبيق والموقع'],
    ['app', 'يظهر في: التطبيق'],
    ['web', 'يظهر في: الموقع'],
  ])('chip for platform %s', async (platform, label) => {
    mountList([row(1, { platform, visibility: vis({ visible: true, label_ar: label }) })]);
    expect(await screen.findByText(label)).toBeTruthy();
    expect(screen.queryByText('متوقف: فعّل البنر ليظهر')).toBeNull();
  });

  it('visible banner has no reason note; absent visibility renders nothing extra', async () => {
    mountList([row(1, { visibility: vis({ visible: true }) }), row(2)]);
    await screen.findByText('بنر 2');
    expect(document.querySelectorAll('[data-testid="promo-visibility-note"]').length).toBe(0);
    expect(document.querySelectorAll('[data-testid="promo-visibility-chip"]').length).toBe(1);
  });
});

function mountForm(promo) {
  adminApi.getPromotion.mockResolvedValue({ data: promo });
  return render(
    <AuthContext.Provider value={{ user: { role: 'admin' } }}>
      <ToastContext.Provider value={toast}>
        <MemoryRouter initialEntries={['/admin/promotions/1/edit']}>
          <Routes><Route path="/admin/promotions/:id/edit" element={<AdminPromotionFormPage />} /></Routes>
        </MemoryRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}

describe('admin form: visibility and platform', () => {
  it('shows the chip and the reason of a hidden banner', async () => {
    mountForm(row(1, { visibility: vis({ reason: 'expired', reason_ar: 'انتهت مدته', label_ar: 'يظهر في: الموقع' }) }));
    expect(await screen.findByText('انتهت مدته')).toBeTruthy();
    expect(screen.getByText('يظهر في: الموقع')).toBeTruthy();
  });

  it.each([
    ['app', 'هذا الإعلان يظهر في التطبيق فقط.'],
    ['web', 'هذا الإعلان يظهر في الموقع فقط.'],
  ])('warns when platform is %s', async (platform, warn) => {
    mountForm(row(1, { platform }));
    expect(await screen.findByText(warn)).toBeTruthy();
  });

  it('no warning for platform all', async () => {
    mountForm(row(1, { platform: 'all' }));
    await screen.findByText('المنصة');
    expect(screen.queryByText(/يظهر في (التطبيق|الموقع) فقط/)).toBeNull();
    await waitFor(() => expect(adminApi.getPromotion).toHaveBeenCalled());
  });
});
