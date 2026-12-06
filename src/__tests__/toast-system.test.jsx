/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { ToastProvider, useToast } from '../context/ToastContext';
import { ApiError } from '../api/client';

let api;
function Probe() {
  api = useToast();
  return null;
}
const setup = () => render(<ToastProvider><Probe /></ToastProvider>);

describe('shared toast system', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows one toast at a time: a new one replaces the old', () => {
    setup();
    act(() => { api.success('الأول'); });
    act(() => { api.success('الثاني'); });
    expect(screen.queryByText('الأول')).toBeNull();
    expect(screen.getByText('الثاني')).toBeTruthy();
  });

  it('dedupes identical toasts with a counter instead of stacking', () => {
    setup();
    act(() => { api.error('فشل'); });
    act(() => { api.error('فشل'); });
    expect(screen.getAllByText('فشل')).toHaveLength(1);
    expect(screen.getByText('×2')).toBeTruthy();
  });

  it('auto-dismisses success after 4s and error after 6s', () => {
    setup();
    act(() => { api.success('تم'); });
    act(() => { vi.advanceTimersByTime(3800); });
    expect(screen.queryByText('تم')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.queryByText('تم')).toBeNull();

    act(() => { api.error('خطأ'); });
    act(() => { vi.advanceTimersByTime(5800); });
    expect(screen.queryByText('خطأ')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.queryByText('خطأ')).toBeNull();
  });

  it('uses assertive alert for errors, polite status otherwise, with a visible close button', () => {
    setup();
    act(() => { api.error('خطأ'); });
    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('aria-live')).toBe('assertive');
    expect(screen.getByLabelText('إغلاق التنبيه')).toBeTruthy();
    act(() => { api.info('معلومة'); });
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  });

  it('dismisses on click and on horizontal swipe', () => {
    setup();
    act(() => { api.info('اضغط'); });
    fireEvent.click(screen.getByText('اضغط'));
    expect(screen.queryByText('اضغط')).toBeNull();

    act(() => { api.info('اسحب'); });
    const el = screen.getByRole('status');
    fireEvent.touchStart(el, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 120, clientY: 2 }] });
    fireEvent.touchEnd(el);
    expect(screen.queryByText('اسحب')).toBeNull();
  });

  it('apiError toast never contains the request id; التفاصيل opens a dialog with the copyable id', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    const err = new ApiError('خطأ في الخادم', 500, null, null, { code: 'SERVER_ERROR', requestId: 'req_5' });
    act(() => { api.apiError(err, 'تعذر'); });
    expect(screen.getByText('خطأ في الخادم')).toBeTruthy();
    expect(screen.queryByText(/req_5/)).toBeNull();
    // the dialog's code is preloaded in idle time in the browser (Round C.7); here: load it, then open
    await import('../components/common/ErrorDetailsDialog');
    await act(async () => { fireEvent.click(screen.getByText('التفاصيل')); });
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(screen.getByText('req_5')).toBeTruthy();
    expect(screen.queryByText('خطأ في الخادم')).toBeNull();
    await act(async () => { fireEvent.click(screen.getByText('انسخ الرقم')); });
    expect(writeText).toHaveBeenCalledWith('req_5');
  });

  it('a validation failure shows no details button', () => {
    setup();
    const err = new ApiError('بيانات غير صحيحة', 422, null, null, { code: 'VALIDATION_FAILED', requestId: 'req_6' });
    act(() => { api.apiError(err, 'تعذر'); });
    expect(screen.queryByText('التفاصيل')).toBeNull();
  });
});
