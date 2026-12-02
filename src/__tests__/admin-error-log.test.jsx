/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '../api/client';
import { ADMIN_ROUTES, getAdminNavGroups } from '../app/adminRoutes';
import { adminChildRoutes } from '../app/router';
import { adminApi } from '../api/admin';
import AdminErrorLogPage from '../pages/admin/AdminErrorLogPage';

const NOT_FOUND = 'لا يوجد سجل لهذا الرقم. غالبًا لم يصل الطلب إلى الخادم بسبب ضعف اتصال العميل أو أنه مرّ عليه أكثر من 30 يومًا.';
const REF = 'a09bfd583c9c764b40736cfa157f2357';
const item = (o = {}) => ({
  ref: REF, created_at: '2026-12-02T14:31:07Z', method: 'POST', path: 'orders/WX-1/payment-proof', status: 403,
  exception_class: 'ForbiddenException', safe_message: 'ليس لديك صلاحية لهذا الإجراء.', user: { id: 17, name: 'أحمد' },
  app_version: '1.4.2+37', platform: 'android', duration_ms: 88, repeat_count: 0, hint_ar: 'العميل ليس صاحب هذا الطلب.', ...o,
});

let getOne; let getList;
const mount = () => render(<MemoryRouter><AdminErrorLogPage /></MemoryRouter>);
const box = () => screen.getByLabelText('الرقم المرجعي');

beforeEach(() => {
  getOne = vi.spyOn(adminApi, 'getErrorEvent').mockResolvedValue({ data: item() });
  getList = vi.spyOn(adminApi, 'listErrorEvents').mockResolvedValue({ data: [], meta: { has_more: false, next_cursor: null } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('error log navigation (admin only)', () => {
  it('is an admin-only route under المحتوى والإعدادات with a unique icon', () => {
    const r = ADMIN_ROUTES.find((x) => x.path === '/admin/error-log');
    expect(r.title).toBe('سجل الأخطاء');
    expect(r.allowedRoles).toEqual(['admin']);
    expect(r.group).toBe('system');
    expect(ADMIN_ROUTES.filter((x) => x.icon === r.icon)).toHaveLength(1);
    expect(getAdminNavGroups('admin').find((g) => g.id === 'system').items.map((i) => i.path)).toContain('/admin/error-log');
    expect(getAdminNavGroups('staff').flatMap((g) => g.items).map((i) => i.path)).not.toContain('/admin/error-log');
    const child = adminChildRoutes().find((c) => c.path === 'error-log');
    expect(child.element.props.allowedRoles).toEqual(['admin']);
  });
});

describe('AdminErrorLogPage', () => {
  it('pasted refs with spaces and uppercase are trimmed and lowercased', async () => {
    mount();
    fireEvent.change(box(), { target: { value: `  ${REF.toUpperCase().slice(0, 16)} ${REF.toUpperCase().slice(16)}\n` } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    await waitFor(() => expect(getOne).toHaveBeenCalledWith(REF));
  });

  it('Enter searches', async () => {
    mount();
    fireEvent.change(box(), { target: { value: REF } });
    fireEvent.submit(box().closest('form'));
    await waitFor(() => expect(getOne).toHaveBeenCalledWith(REF));
  });

  it('a malformed ref shows the Arabic message inline and sends nothing', () => {
    mount();
    fireEvent.change(box(), { target: { value: 'abc123' } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    expect(screen.getByText(/32 حرفًا/)).toBeTruthy();
    expect(getOne).not.toHaveBeenCalled();
  });

  it('renders the found event with status, endpoint, user link, version, platform, duration and the hint', async () => {
    getOne.mockResolvedValue({ data: item({ repeat_count: 3 }) });
    mount();
    fireEvent.change(box(), { target: { value: REF } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    const card = await screen.findByTestId('error-detail');
    const c = within(card);
    expect(c.getByText('2026/12/02 16:31:07')).toBeTruthy();
    expect(c.getByText('POST orders/WX-1/payment-proof')).toBeTruthy();
    expect(c.getByText('403 لا صلاحية')).toBeTruthy();
    expect(c.getByText('ForbiddenException')).toBeTruthy();
    expect(c.getByText('ليس لديك صلاحية لهذا الإجراء.')).toBeTruthy();
    expect(c.getByText('أحمد').closest('a').getAttribute('href')).toBe('/admin/customers?id=17');
    expect(c.getByText('1.4.2+37')).toBeTruthy();
    expect(c.getByText('تطبيق أندرويد')).toBeTruthy();
    expect(c.queryByText('android')).toBeNull();
    expect(c.getByText(/88/)).toBeTruthy();
    expect(c.getByText('تكرر 3 مرة')).toBeTruthy();
    expect(c.getByText('العميل ليس صاحب هذا الطلب.')).toBeTruthy();
  });

  it('a guest error shows زائر and no repeat row when repeat_count is 0', async () => {
    getOne.mockResolvedValue({ data: item({ user: null }) });
    mount();
    fireEvent.change(box(), { target: { value: REF } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    const card = await screen.findByTestId('error-detail');
    expect(within(card).getByText('زائر')).toBeTruthy();
    expect(within(card).queryByText(/تكرر/)).toBeNull();
  });

  it('not found shows the exact owner message', async () => {
    getOne.mockRejectedValue(new ApiError(NOT_FOUND, 404, null, null, { code: 'NOT_FOUND' }));
    mount();
    fireEvent.change(box(), { target: { value: REF } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    expect(await screen.findByText(NOT_FOUND)).toBeTruthy();
  });

  it('clear empties the box and the result', async () => {
    mount();
    fireEvent.change(box(), { target: { value: REF } });
    fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
    await screen.findByTestId('error-detail');
    fireEvent.click(screen.getByRole('button', { name: 'مسح' }));
    expect(box().value).toBe('');
    expect(screen.queryByTestId('error-detail')).toBeNull();
  });

  it('explains which statuses are not recorded', () => {
    mount();
    expect(screen.getByText(/404 و409 و429/)).toBeTruthy();
  });

  it('lists recent errors and a row opens the detail with its hint', async () => {
    getList.mockResolvedValue({ data: [item({ ref: 'b'.repeat(32), hint_ar: 'تلميح الصف' })], meta: { has_more: false, next_cursor: null } });
    mount();
    const row = await screen.findByRole('button', { name: /POST orders\/WX-1\/payment-proof/ });
    fireEvent.click(row);
    const card = await screen.findByTestId('error-detail');
    expect(within(card).getByText('تلميح الصف')).toBeTruthy();
    expect(getOne).not.toHaveBeenCalled();
  });

  it('shows the empty state', async () => {
    mount();
    expect(await screen.findByText('لا توجد أخطاء مسجلة تطابق التصفية.')).toBeTruthy();
  });

  it('filters change the request params', async () => {
    mount();
    await waitFor(() => expect(getList).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('الحالة'), { target: { value: '403' } });
    await waitFor(() => expect(getList).toHaveBeenLastCalledWith({ status: '403' }));
    fireEvent.change(screen.getByLabelText('المنصة'), { target: { value: 'web' } });
    await waitFor(() => expect(getList).toHaveBeenLastCalledWith({ status: '403', platform: 'web' }));
    fireEvent.change(screen.getByLabelText('من تاريخ'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('بداية العنوان'), { target: { value: 'orders' } });
    fireEvent.change(screen.getByLabelText('إصدار التطبيق', { selector: '#el-version' }), { target: { value: '1.4.2+37' } });
    await waitFor(() => expect(getList).toHaveBeenLastCalledWith({
      status: '403', platform: 'web', date_from: '2026-12-01', endpoint: 'orders', app_version: '1.4.2+37',
    }));
  });

  it('cursor paging appends the next page with the same filters', async () => {
    getList.mockResolvedValueOnce({ data: [item({ ref: 'c'.repeat(32), path: 'auth/login' })], meta: { has_more: true, next_cursor: 'CUR1' } });
    getList.mockResolvedValueOnce({ data: [item({ ref: 'd'.repeat(32), path: 'orders/second' })], meta: { has_more: false, next_cursor: null } });
    mount();
    await screen.findByRole('button', { name: /auth\/login/ });
    fireEvent.click(screen.getByRole('button', { name: 'عرض المزيد' }));
    await screen.findByRole('button', { name: /orders\/second/ });
    expect(getList).toHaveBeenLastCalledWith({ cursor: 'CUR1' });
    expect(screen.getByRole('button', { name: /auth\/login/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'عرض المزيد' })).toBeNull();
  });
});
