/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import FaqPage from '../pages/store/FaqPage';

const server = setupServer(
  http.get('*/api/v1/pages/faq', () => HttpResponse.json({
    success: true,
    data: { slug: 'faq', title: 'الأسئلة الشائعة', body: '## الطلب\n### كيف أطلب؟\nمن السلة.', effective_date: null, updated_at: '2026-12-01T10:00:00Z', etag: 'W/"1"', lang: 'ar' },
  })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());
beforeEach(() => localStorage.clear());

const withShop = (shopInfo) => (
  <MemoryRouter initialEntries={['/faq']}>
    <Routes>
      <Route element={<Outlet context={{ shopInfo }} />}>
        <Route path="/faq" element={<FaqPage />} />
      </Route>
    </Routes>
  </MemoryRouter>
);

describe('FaqPage (stored page)', () => {
  it('renders the stored title, the search input and the questions', async () => {
    render(withShop(null));
    expect(await screen.findByRole('heading', { level: 1, name: 'الأسئلة الشائعة' })).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'ابحث في الأسئلة الشائعة' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'كيف أطلب؟' })).toBeTruthy();
  });

  it('shows support links from shop settings, never hard-coded numbers', async () => {
    render(withShop({ whatsapp: '0911111111', phone: '0911111111' }));
    await screen.findByRole('heading', { level: 1, name: 'الأسئلة الشائعة' });
    expect(screen.getByText('تواصل عبر واتساب').closest('a').getAttribute('href')).toBe('https://wa.me/249911111111');
  });

  it('hides support links when the shop has not configured numbers', async () => {
    const { container } = render(withShop(null));
    await screen.findByRole('heading', { level: 1, name: 'الأسئلة الشائعة' });
    expect(container.innerHTML).not.toContain('wa.me');
    expect(container.innerHTML).not.toContain('tel:');
  });
});
