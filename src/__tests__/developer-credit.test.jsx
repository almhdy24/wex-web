// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../api/products', () => ({
  productsApi: { getPage: vi.fn(async (slug) => ({ data: { title: 'عن المتجر', body: 'نص الصفحة', is_active: 1, slug } })) },
}));

import ContentPage from '../pages/store/ContentPage';

const renderPage = (slug) => render(<MemoryRouter><ContentPage slug={slug} /></MemoryRouter>);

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
