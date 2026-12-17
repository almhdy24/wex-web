// @vitest-environment jsdom
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { CartProvider } from '../context/CartContext';
import CartPage from '../pages/store/CartPage';
import { ordersApi } from '../api/orders';
import { productsApi } from '../api/products';

vi.mock('../api/products', () => ({ productsApi: { getShopInfo: vi.fn().mockResolvedValue({ data: null }) } }));
vi.mock('../api/orders', () => ({ ordersApi: { quote: vi.fn(), createOrder: vi.fn(), getOrders: vi.fn() } }));

it('uses a matching server quote and ignores a slower response after a quantity edit', async () => {
  localStorage.setItem('wex_cart_items', JSON.stringify([{ id: 101, quantity: 1, price_sdg: 100, name: 'Test laptop' }]));
  const first = Promise.withResolvers();
  const response = (available, price) => ({ data: {
    items: [{ product_id: 101, available, unit_price_sdg: price }],
    total_sdg: price * 2, subtotal_sdg: price * 2, discount_sdg: 0,
  } });
  ordersApi.quote.mockReturnValueOnce(first.promise).mockResolvedValueOnce(response(true, 200))
    .mockResolvedValueOnce(response(false, 200));
  render(<MemoryRouter><CartProvider><CartPage /></CartProvider></MemoryRouter>);
  expect(screen.getByText('الإجمالي التقديري')).toBeTruthy();
  await waitFor(() => expect(ordersApi.quote).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByLabelText('زيادة الكمية'));
  await screen.findByText('الإجمالي');
  expect(screen.queryByText(/خصم المتجر/)).toBeNull();
  await act(async () => first.resolve(response(false, 10)));
  expect(JSON.parse(localStorage.getItem('wex_cart_items'))[0]).toMatchObject({ quantity: 2, price_sdg: 200 });
  expect(screen.queryByText('الكمية المطلوبة غير متوفرة')).toBeNull();
  fireEvent.click(screen.getByLabelText('زيادة الكمية'));
  await screen.findByText('الكمية المطلوبة غير متوفرة');
  expect(screen.getByText('راجع الكميات غير المتوفرة').closest('button').disabled).toBe(true);
  expect(productsApi.getShopInfo).toHaveBeenCalledTimes(1);
  expect(ordersApi.quote).toHaveBeenCalledTimes(3);
});

it('keeps keyboard and tap confirmation blocked until the current pickup price arrives', async () => {
  const { default: CheckoutPage } = await import('../pages/store/CheckoutPage');
  const { AuthContext } = await import('../context/AuthContext');
  const { ToastContext } = await import('../context/ToastContext');
  localStorage.setItem('wex_cart_items', JSON.stringify([{ id: 101, quantity: 1, price_sdg: 100, name: 'Test laptop' }]));
  const pending = Promise.withResolvers();
  ordersApi.quote.mockReturnValueOnce(pending.promise);
  const { container } = render(
    <MemoryRouter initialEntries={['/checkout?step=3']}>
      <AuthContext.Provider value={{ user: { id: 1, phone: '0912345678' }, isAuthenticated: true }}>
        <ToastContext.Provider value={{ success: vi.fn() }}>
          <CartProvider><CheckoutPage initialShippingZones={[]} initialShopInfo={{}} /></CartProvider>
        </ToastContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
  const confirm = container.querySelector('button[form="checkout-step-form"]');
  expect(confirm.textContent).toContain('تأكيد الطلب');
  expect(confirm.disabled).toBe(true);
  fireEvent.submit(container.querySelector('#checkout-step-form'));
  expect(ordersApi.createOrder).not.toHaveBeenCalled();
  await act(async () => pending.resolve({ data: {
    items: [{ product_id: 101, available: true, unit_price_sdg: 100 }],
    subtotal_sdg: 100, discount_sdg: 0, total_sdg: 100, delivery_fee_sdg: 0,
  } }));
  await waitFor(() => expect(confirm.disabled).toBe(false));
  expect(container.textContent).not.toContain('خصم المتجر');
});

it('retries page two without losing or repeating the first order', async () => {
  const { default: OrdersPage } = await import('../pages/store/OrdersPage');
  const row = (id) => ({ id, order_number: 'WEX-' + id, status: 'completed', total_sdg: 100, created_at: '2026-12-01' });
  const meta = { total_pages: 2 };
  ordersApi.getOrders.mockResolvedValueOnce({ data: [row(2)], meta })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: [row(2), row(1)], meta });
  const { container } = render(<MemoryRouter><OrdersPage /></MemoryRouter>);
  fireEvent.click(await screen.findByText('عرض طلبات أقدم'));
  fireEvent.click(await screen.findByText('إعادة تحميل الطلبات السابقة'));
  await waitFor(() => expect(container.querySelector('a[href="/orders/WEX-1"]')).toBeTruthy());
  expect(container.querySelectorAll('a[href="/orders/WEX-2"]')).toHaveLength(1);
  expect(screen.queryByText('عرض طلبات أقدم')).toBeNull();
  expect(ordersApi.getOrders.mock.calls[2][0].page).toBe(2);
});
