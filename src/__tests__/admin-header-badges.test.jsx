/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import fs from 'node:fs';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { formatBadgeCount, pendingTransfersOf } from '../utils/badgeCount';

const dash = vi.hoisted(() => ({ data: { pending_transfers: 150, pending_reviews_count: 3 } }));
vi.mock('../features/dashboard/sharedDashboard', () => ({ dashboardCache: { get: () => Promise.resolve({ data: dash.data }) } }));
vi.mock('../api/admin', () => ({ adminApi: { getActivity: () => Promise.resolve({ data: [], meta: { cursor: 0 } }), getOrders: vi.fn(), getProducts: vi.fn() } }));
vi.mock('../hooks/useIdleTimer', () => ({ useIdleTimer: () => ({ isWarning: false, resetTimer: () => {} }) }));
vi.mock('../hooks/useFocusRefresh', () => ({ default: () => ({ markLoaded: () => {} }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin', name: 'مدير' }, logout: vi.fn() }) }));

import AdminShell from '../components/admin/AdminShell';
import { useAdminHeader } from '../components/admin/AdminHeaderContext';

function DetailPage() {
  useAdminHeader({ title: 'WEX-20261201-AB12', status: 'payment_review' });
  return <p>content</p>;
}
const shell = (path, child) => render(<MemoryRouter initialEntries={[path]}><AdminShell>{child}</AdminShell></MemoryRouter>);

describe('badge helpers', () => {
  it('caps at 99+, hides zero, reads data.pending_transfers only', () => {
    expect(formatBadgeCount(0)).toBe('');
    expect(formatBadgeCount(7)).toBe('7');
    expect(formatBadgeCount(99)).toBe('99');
    expect(formatBadgeCount(100)).toBe('99+');
    expect(pendingTransfersOf({ pending_transfers: 4, pending_reviews_count: 9 })).toBe(4);
    expect(pendingTransfersOf({ pending_reviews_count: 9 })).toBe(0);
  });
});

describe('admin header', () => {
  beforeEach(() => { window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); });

  it('shows the order number and the status chip, not just the route title', () => {
    shell('/admin/orders/WEX-20261201-AB12', <DetailPage />);
    expect(screen.getByText('WEX-20261201-AB12')).toBeTruthy();
    expect(screen.getAllByText('قيد المراجعة').length).toBeGreaterThan(0);
    expect(screen.queryByText('تفاصيل الطلب')).toBeNull();
  });

  it('header icons have aria-label, title and 44 px targets (CSS)', () => {
    shell('/admin/orders/WEX-1', <DetailPage />);
    for (const name of ['تنبيه صوتي للطلبات الجديدة', 'فتح البحث السريع']) {
      const b = screen.getByRole('button', { name });
      expect(b.getAttribute('title'), name).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: /الإشعارات/ }).getAttribute('title')).toBe('الإشعارات');
    const css = fs.readFileSync('src/components/admin/AdminShell.module.css', 'utf8');
    for (const cls of ['iconBtn', 'mobileSearchBtn']) expect(css).toMatch(new RegExp(`\\.${cls} \\{[^}]*(width|height): 44px`));
    expect(css).toMatch(/\.mobileBackBtn \{[^}]*min-block-size: 44px/);
  });

  it('the sound button is a toggle: aria-pressed flips and the icon changes', () => {
    shell('/admin/orders/WEX-1', <DetailPage />);
    const b = screen.getByRole('button', { name: 'تنبيه صوتي للطلبات الجديدة' });
    expect(b.getAttribute('aria-pressed')).toBe('false');
    const before = b.innerHTML;
    fireEvent.click(b);
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(b.innerHTML).not.toBe(before);
  });

  it('bell badge shows data.pending_transfers capped at 99+; the payments tab shows it too', async () => {
    shell('/admin/payments', <p>list</p>);
    await waitFor(() => expect(screen.getByRole('button', { name: /الإشعارات، 150 تحويل/ })).toBeTruthy());
    expect(within(screen.getByRole('button', { name: /الإشعارات، 150 تحويل/ })).getByText('99+')).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'شريط التنقل الرئيسي' })).getByText('99+')).toBeTruthy();
  });
});
