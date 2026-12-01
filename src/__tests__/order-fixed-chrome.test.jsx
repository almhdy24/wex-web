/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, fireEvent } from '@testing-library/react';
import { PRIMARY_ACTION_BY_STATUS, primaryRow } from '../features/orders/statusActions';
import { getOrderActions } from '../features/orders/orderLogic';
import { ORDER_STATUSES, canTransitionOrder } from '../utils/orderState';
import { isAdminDetailRoute, isTopLevelAdminRoute } from '../app/adminRoutes';
import OrderActionBar from '../features/orders/OrderActionBar';

const read = (p) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
const order = (status, extra = {}) => ({ order_number: 'WEX-1', status, delivery_type: 'pickup', proofs: [], ...extra });

describe('status -> primary action table', () => {
  it('has a row for every API status and nothing else', () => {
    expect(Object.keys(PRIMARY_ACTION_BY_STATUS).sort()).toEqual(Object.values(ORDER_STATUSES).sort());
  });
  it('labels by status', () => {
    const pend = getOrderActions(order('payment_review', { proofs: [{ id: 3, status: 'pending' }] }));
    expect(pend.primary.label).toBe('اعتماد التحويل');
    expect(pend.secondary.find((a) => a.id === 'review:reject').label).toBe('رفض التحويل');
    expect(getOrderActions(order('confirmed')).primary.label).toBe('جاهز للاستلام');
    expect(getOrderActions(order('confirmed', { delivery_type: 'delivery' })).primary.label).toBe('تسليم للمندوب');
    expect(getOrderActions(order('ready_for_pickup')).primary.label).toBe('تم التسليم');
    expect(getOrderActions(order('out_for_delivery', { delivery_type: 'delivery' })).primary.label).toBe('تم التسليم');
  });
  it('waiting and terminal statuses have no primary action, for pickup and delivery', () => {
    for (const s of ['pending_payment', 'completed', 'cancelled', 'expired']) {
      for (const d of ['pickup', 'delivery']) {
        expect(primaryRow(s, { delivery: d === 'delivery' }), s).toBeNull();
        expect(getOrderActions(order(s, { delivery_type: d })).primary, s).toBeNull();
      }
    }
  });
  it('every status-kind row is a legal transition', () => {
    for (const [s, row] of Object.entries(PRIMARY_ACTION_BY_STATUS)) {
      [row, row?.pickup, row?.delivery].filter((r) => r?.kind === 'status').forEach((r) => expect(canTransitionOrder(s, r.to), `${s} -> ${r.to}`).toBe(true));
    }
  });
});

describe('one fixed bar on detail screens', () => {
  it('detail routes hide the tab bar, list routes keep it', () => {
    for (const p of ['/admin/orders/WEX-20261201-AB12', '/admin/products/12/edit', '/admin/products/new', '/admin/promotions/new', '/admin/promotions/3/edit']) {
      expect(isAdminDetailRoute(p), p).toBe(true);
      expect(isTopLevelAdminRoute(p), p).toBe(false);
    }
    for (const p of ['/admin', '/admin/orders', '/admin/payments', '/admin/products', '/admin/settings']) expect(isAdminDetailRoute(p), p).toBe(false);
  });
  it('AdminShell does not render the bottom tab bar on detail routes and the layout marks the root', () => {
    const shell = read('src/components/admin/AdminShell.jsx');
    expect(shell).toMatch(/!hideTabBar && \(\s*<nav className=\{styles\.bottomTabBar\}/);
    expect(read('src/layouts/AdminLayout.jsx')).toContain("data-detail={isAdminDetailRoute(location.pathname)");
  });
  it('shared CSS vars: the tab bar height is 0 on detail screens and content padding = bar height + inset', () => {
    const css = read('src/styles/admin.css');
    expect(css).toMatch(/\.admin-root\[data-detail='true'\]\s*\{[^}]*--admin-tab-bar-height:\s*0px[^}]*--admin-bar-safe:\s*env\(safe-area-inset-bottom/);
    expect(css).toMatch(/--admin-content-bottom:\s*calc\(var\(--savebar-h,\s*env\(safe-area-inset-bottom/);
    expect(read('src/pages/admin/AdminOrderDetailPage.module.css')).toContain('var(--admin-content-bottom');
    expect(read('src/features/orders/orders.module.css')).toMatch(/\.bar \{[^}]*padding-block-end: calc\(var\(--space-2\) \+ var\(--admin-bar-safe/);
  });
});

describe('OrderActionBar on a phone', () => {
  const actions = getOrderActions(order('payment_review', { proofs: [{ id: 3, status: 'pending' }] }));
  const bar = { primary: actions.primary, secondary: [...actions.secondary, actions.danger] };
  it("secondary button is 'خيارات الطلب' (never 'المزيد'), opens a sheet; reject sits next to approve", () => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const onAction = vi.fn();
    render(<OrderActionBar actions={bar} onAction={onAction} />);
    expect(screen.queryByText('المزيد')).toBeNull();
    expect(screen.getByRole('button', { name: 'اعتماد التحويل' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'رفض التحويل' }));
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'review:reject' }));
    fireEvent.click(screen.getByRole('button', { name: 'خيارات الطلب' }));
    expect(screen.getAllByRole('button', { name: 'رفض التحويل' }).length).toBe(2);
    expect(screen.getByRole('button', { name: 'إلغاء الطلب' })).toBeTruthy();
  });
});
