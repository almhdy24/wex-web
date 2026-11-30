/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import OrderDetailPage from '../src/pages/store/OrderDetailPage';
import PendingOrderBanner from '../src/components/common/PendingOrderBanner';
import { AuthContext } from '../src/context/AuthContext';
import { ordersApi } from '../src/api/orders';

vi.mock('../src/api/orders');

describe('Customer Order & Payment Journey Tests', () => {
  const mockUser = { id: 1, name: 'محمد أحمد', phone: '0912345678', email: 'cust@example.com' };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  const renderWithContext = (ui, { route = '/orders/WEX-1001' } = {}) => {
    return render(
      <AuthContext.Provider
        value={{
          user: mockUser,
          isAuthenticated: true,
          token: 'mock-token',
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[route]}>
          {ui}
        </MemoryRouter>
      </AuthContext.Provider>
    );
  };

  it('Journey (a): Checkout -> creates order -> navigates to payment screen and auto-scrolls to receipt upload', async () => {
    const scrollMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollMock;

    const pendingOrder = {
      order_number: 'WEX-1001',
      status: 'pending_payment',
      status_label: 'بانتظار السداد',
      total_sdg: 450000,
      lock_expires_at: new Date(Date.now() + 3600000).toISOString(),
      items: [{ id: 1, name: 'ThinkPad T480', quantity: 1, line_total_sdg: 450000 }],
      payment_proofs: [],
    };

    ordersApi.getOrderDetail.mockResolvedValue({ success: true, data: pendingOrder });

    renderWithContext(
      <Routes>
        <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
      </Routes>,
      { route: { pathname: '/orders/WEX-1001', state: { justCreated: true } } }
    );

    await waitFor(() => {
      expect(scrollMock).toHaveBeenCalledWith(
        expect.objectContaining({
          block: 'center',
        })
      );
    });
  });

  it('Journey (b): Upload proof -> UI switches to "under review" and upload CTA disappears everywhere', async () => {
    const underReviewOrder = {
      order_number: 'WEX-1002',
      status: 'payment_review',
      status_label: 'قيد المراجعة',
      total_sdg: 450000,
      lock_expires_at: new Date(Date.now() + 3600000).toISOString(),
      items: [{ id: 1, name: 'ThinkPad T480', quantity: 1, line_total_sdg: 450000 }],
      payment_proofs: [{ id: 10, status: 'pending', created_at: new Date().toISOString() }],
    };

    ordersApi.getOrderDetail.mockResolvedValue({ success: true, data: underReviewOrder });
    ordersApi.getOrders.mockResolvedValue({ success: true, data: [underReviewOrder] });

    // 1. Payment Screen (OrderDetailPage)
    const { unmount } = renderWithContext(
      <Routes>
        <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
      </Routes>,
      { route: '/orders/WEX-1002' }
    );

    // Assert under review badge/label is visible
    await waitFor(() => {
      // The status appears in the badge and the payment block: assert at least one.
      expect(screen.getAllByText(/قيد المراجعة/i).length).toBeGreaterThan(0);
    });

    // Assert the upload action CTA button does NOT exist when under review
    expect(screen.queryByText(/ارفع إشعار التحويل/i)).toBeNull();
    unmount();

    // 2. Pending Order Banner must not show upload CTA for orders under review
    renderWithContext(<PendingOrderBanner />, { route: '/catalog' });
    // If order is in payment_review, banner should NOT show upload CTA or should not show banner
    await waitFor(() => {
      expect(screen.queryByText(/ارفع إشعار التحويل/i)).toBeNull();
    });
  });

  it('Journey (c): Expired order shows the expired state and forbids payment upload', async () => {
    const expiredOrder = {
      order_number: 'WEX-1003',
      status: 'expired',
      status_label: 'ملغي لانتهاء المهلة',
      total_sdg: 350000,
      lock_expires_at: new Date(Date.now() - 3600000).toISOString(),
      items: [{ id: 2, name: 'Dell Latitude 7490', quantity: 1, line_total_sdg: 350000 }],
      payment_proofs: [],
    };

    ordersApi.getOrderDetail.mockResolvedValue({ success: true, data: expiredOrder });

    renderWithContext(
      <Routes>
        <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
      </Routes>,
      { route: '/orders/WEX-1003' }
    );

    await waitFor(() => {
      expect(screen.getAllByText(/انتهاء المهلة|ملغي|منتهي/i).length).toBeGreaterThan(0);
    });

    // Upload CTA must not exist for expired order
    expect(screen.queryByText(/ارفع إشعار التحويل/i)).toBeNull();
  });

  it('Journey (d): Rejected proof shows the shop note and allows a new upload', async () => {
    const rejectedOrder = {
      order_number: 'WEX-1004',
      status: 'pending_payment',
      status_label: 'بانتظار السداد',
      total_sdg: 350000,
      lock_expires_at: new Date(Date.now() + 3600000).toISOString(),
      items: [{ id: 3, name: 'HP EliteBook 840 G5', quantity: 1, line_total_sdg: 350000 }],
      payment_proofs: [
        {
          id: 11,
          status: 'rejected',
          review_note: 'رقم الإشعار غير مقروء في الصورة',
          created_at: new Date().toISOString(),
        },
      ],
    };

    ordersApi.getOrderDetail.mockResolvedValue({ success: true, data: rejectedOrder });

    renderWithContext(
      <Routes>
        <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
      </Routes>,
      { route: '/orders/WEX-1004' }
    );

    await waitFor(() => {
      // Must show the rejection note
      expect(screen.getAllByText(/رقم الإشعار غير مقروء في الصورة/i).length).toBeGreaterThan(0);
    });

    // And allows a new upload
    expect(Boolean(screen.getByText(/ارفع إشعار/i))).toBe(true);
  });
});
