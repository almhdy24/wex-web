/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ApproveTransferSheet, RejectTransferSheet, APPROVE_ARM_MS } from '../features/orders/TransferReviewSheets';
import { validateReject, REJECT_REASON_CODES } from '../features/orders/orderLogic';

const order = { order_number: 'WEX-20261201-AB12', total_sdg: 1250000, bank_details: { bank_name: 'بنك الخرطوم' } };
const proof = { id: 9, sender_name: 'أحمد علي', reference_number: '778899', status: 'pending' };

describe('ApproveTransferSheet', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows order number, SDG amount with ج.س after the number, sender and the receipt', () => {
    render(<ApproveTransferSheet order={order} proof={proof} image={{ url: 'blob:x' }} onClose={() => {}} onConfirm={() => Promise.resolve()} />);
    expect(screen.getByText('WEX-20261201-AB12')).toBeTruthy();
    expect(screen.getByText('1,250,000 ج.س')).toBeTruthy();
    expect(screen.getByText('أحمد علي')).toBeTruthy();
    expect(screen.getByText('بنك الخرطوم')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تكبير صورة الإشعار' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'رجوع' })).toBeTruthy();
  });

  it('approve is disabled for the first 1000 ms, then enabled', () => {
    render(<ApproveTransferSheet order={order} proof={proof} image={{ url: 'blob:x' }} onClose={() => {}} onConfirm={() => Promise.resolve()} />);
    const btn = () => screen.getByRole('button', { name: 'اعتمد التحويل' });
    expect(btn().disabled).toBe(true);
    act(() => { vi.advanceTimersByTime(APPROVE_ARM_MS - 1); });
    expect(btn().disabled).toBe(true);
    act(() => { vi.advanceTimersByTime(1); });
    expect(btn().disabled).toBe(false);
  });

  it('a click before the delay sends nothing; fast double click sends one request; disabled while it runs', async () => {
    let resolve;
    const onConfirm = vi.fn(() => new Promise((r) => { resolve = r; }));
    render(<ApproveTransferSheet order={order} proof={proof} image={{ url: 'blob:x' }} onClose={() => {}} onConfirm={onConfirm} />);
    const btn = () => screen.getByRole('button', { name: 'اعتمد التحويل' });
    fireEvent.click(btn());
    expect(onConfirm).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(APPROVE_ARM_MS); });
    fireEvent.click(btn());
    fireEvent.click(btn());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(btn().disabled).toBe(true);
    await act(async () => { resolve(); });
  });

  it('keeps the sheet open and shows the server error when approving fails', async () => {
    const onConfirm = vi.fn(() => Promise.reject(Object.assign(new Error('x'), { status: 500, requestId: 'req-1', message: 'تعذر الاعتماد من الخادم.' })));
    render(<ApproveTransferSheet order={order} proof={proof} image={{ url: 'blob:x' }} onClose={() => {}} onConfirm={onConfirm} />);
    act(() => { vi.advanceTimersByTime(APPROVE_ARM_MS); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'اعتمد التحويل' })); });
    expect(screen.getByRole('alert').textContent).toContain('req-1');
    expect(screen.getByRole('button', { name: 'اعتمد التحويل' }).disabled).toBe(false);
  });
});

describe('RejectTransferSheet', () => {
  it('has the five reasons; submit needs one; other needs text (max 300)', async () => {
    expect(REJECT_REASON_CODES.map((r) => r.label)).toEqual(['الإشعار غير واضح', 'المبلغ غير مطابق', 'حساب غير صحيح', 'إشعار مكرر', 'سبب آخر']);
    expect(validateReject({ code: 'other', text: ' ' }).reason_text).toBeTruthy();
    expect(validateReject({ code: 'other', text: 'x'.repeat(301) }).reason_text).toBeTruthy();
    expect(validateReject({ code: 'unclear_receipt', text: '' })).toEqual({});
    const onConfirm = vi.fn(() => Promise.resolve());
    render(<RejectTransferSheet order={order} onClose={() => {}} onConfirm={onConfirm} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'ارفض التحويل' })); });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('اختر سبب الرفض.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'سبب آخر' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'ارفض التحويل' })); });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('اكتب سبب الرفض.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('اكتب السبب (يظهر للعميل)'), { target: { value: 'الإيصال قديم' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'ارفض التحويل' })); });
    expect(onConfirm).toHaveBeenCalledWith({ reason_code: 'other', reason_text: 'الإيصال قديم' });
  });

  it("shows the server's 422 field errors inline", async () => {
    const err = Object.assign(new Error('invalid'), { status: 422, fields: { reason_text: ['السبب يحتوي كلمات غير مسموحة.'] } });
    render(<RejectTransferSheet order={order} onClose={() => {}} onConfirm={() => Promise.reject(err)} />);
    fireEvent.click(screen.getByRole('button', { name: 'سبب آخر' }));
    fireEvent.change(screen.getByLabelText('اكتب السبب (يظهر للعميل)'), { target: { value: 'نص' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'ارفض التحويل' })); });
    expect(screen.getByText('السبب يحتوي كلمات غير مسموحة.')).toBeTruthy();
  });
});
