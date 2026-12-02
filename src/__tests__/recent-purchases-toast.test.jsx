/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RecentPurchasesToast from '../components/store/RecentPurchasesToast';

const html = (purchases) => renderToStaticMarkup(
  <MemoryRouter initialEntries={['/']}>
    <RecentPurchasesToast purchases={purchases} tickerEnabled />
  </MemoryRouter>
);

describe('RecentPurchasesToast', () => {
  it('shows the anonymised label from the API next to the product', () => {
    const out = html([{ label: 'عميل من أم درمان', product_name: 'ThinkPad T14', thumbnail: null, purchased_at: new Date().toISOString() }]);
    expect(out).toContain('عميل من أم درمان');
    expect(out).toContain('ThinkPad T14');
  });
  it('never prints a label that is not the anonymised form', () => {
    const out = html([{ label: 'محمد 0912345678', product_name: 'X1', thumbnail: null, purchased_at: new Date().toISOString() }]);
    expect(out).not.toContain('0912345678');
    expect(out).toContain('عميل');
  });
});
