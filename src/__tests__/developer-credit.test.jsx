// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import StorePage from '../pages/store/StorePage';

const server = setupServer(
  http.get('*/api/v1/pages/:slug', ({ params }) => HttpResponse.json({
    success: true,
    data: { slug: params.slug, title: 'عن المتجر', body: 'نص الصفحة', effective_date: null, updated_at: '2026-12-01T10:00:00Z', etag: 'W/"1"', lang: 'ar' },
  })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());
beforeEach(() => localStorage.clear());

const renderPage = (slug) => render(<MemoryRouter><StorePage slug={slug} /></MemoryRouter>);

describe('developer credit on the About page', () => {
  it('shows logo, name, brand and the request link on about', async () => {
    renderPage('about');
    await waitFor(() => expect(screen.getByText('نص الصفحة')).toBeTruthy());
    expect(screen.getByText('المهدي عبدالله')).toBeTruthy();
    expect(screen.getByText('Elmahdi Dev')).toBeTruthy();
    expect(screen.getByAltText('شعار Elmahdi Dev').getAttribute('src')).toBe('/brand/elmahdi-dev.svg');
    const cta = screen.getByText('اطلب نظامك');
    expect(cta.getAttribute('href')).toBe('https://almhdy24.com/request/');
    expect(cta.getAttribute('rel')).toContain('noopener');
  });

  it('does not appear on other store pages', async () => {
    renderPage('privacy');
    await waitFor(() => expect(screen.getByText('نص الصفحة')).toBeTruthy());
    expect(screen.queryByText('المهدي عبدالله')).toBeNull();
  });
});
