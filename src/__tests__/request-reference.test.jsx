/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { apiClient, ApiError, _resetRefreshState } from '../api/client';
import { newRequestId, getPlatform, khartoumIso } from '../utils/requestMeta';
import { buildApiErrorToast } from '../utils/apiToast';
import { ToastProvider, useToast } from '../context/ToastContext';

let config = { whatsapp_number: '0911111111' };
vi.mock('../hooks/useAppConfig', () => ({ useAppConfig: () => ({ config }) }));

const ok = (body = { success: true, data: {} }) => ({
  ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, clone() { return this; },
});
const fail = (status, body = {}) => ({
  ok: false, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, clone() { return this; },
});

beforeEach(() => _resetRefreshState());
afterEach(() => { vi.restoreAllMocks(); cleanup(); config = { whatsapp_number: '0911111111' }; window.history.pushState({}, '', '/'); });

describe('request headers', () => {
  it('newRequestId is 32 lowercase hex and unique', () => {
    const ids = new Set(Array.from({ length: 200 }, newRequestId));
    expect(ids.size).toBe(200);
    ids.forEach((id) => expect(id).toMatch(/^[0-9a-f]{32}$/));
  });

  it('never uses Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    newRequestId();
    expect(spy).not.toHaveBeenCalled();
  });

  it('sends a fresh X-Request-Id, X-App-Version and X-Platform on every request', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    await apiClient('/a');
    await apiClient('/b');
    const [h1, h2] = f.mock.calls.map((c) => c[1].headers);
    expect(h1.get('x-request-id')).toMatch(/^[0-9a-f]{32}$/);
    expect(h2.get('x-request-id')).toMatch(/^[0-9a-f]{32}$/);
    expect(h1.get('x-request-id')).not.toBe(h2.get('x-request-id'));
    expect(h1.get('x-app-version')).toBeTruthy();
    expect(h1.get('x-app-version').length).toBeLessThanOrEqual(20);
    expect(h1.get('x-platform')).toBe('web');
  });

  it('platform is admin inside the admin PWA', async () => {
    window.history.pushState({}, '', '/admin/orders');
    expect(getPlatform()).toBe('admin');
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    await apiClient('/a');
    expect(f.mock.calls[0][1].headers.get('x-platform')).toBe('admin');
  });

  it('the failed request id is on the ApiError (server failure and network failure)', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(fail(500, { error: { code: 'SERVER_ERROR', message: 'x', request_id: 'other' } }));
    const e1 = await apiClient('/a').catch((e) => e);
    expect(e1.requestId).toBe(f.mock.calls[0][1].headers.get('x-request-id'));
    f.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const e2 = await apiClient('/a').catch((e) => e);
    expect(e2.status).toBe(0);
    expect(e2.requestId).toBe(f.mock.calls[1][1].headers.get('x-request-id'));
  });

  it('a network failure toast offers التفاصيل with that id', () => {
    const e = new ApiError('تعذّر الاتصال', 0, null, null, { requestId: 'a'.repeat(32) });
    expect(buildApiErrorToast(e, 'x').requestId).toBe('a'.repeat(32));
  });
});

describe('khartoumIso', () => {
  it('is Khartoum local 24h with Western digits', () => {
    expect(khartoumIso(new Date('2026-12-02T22:05:09Z'))).toBe('2026-12-03T00:05:09+02:00');
  });
});

let toastApi;
function Probe() { toastApi = useToast(); return null; }

describe('error details dialog', () => {
  const ID = 'ab12'.repeat(8);
  const open = async () => {
    render(<ToastProvider><Probe /></ToastProvider>);
    act(() => { toastApi.apiError(new ApiError('خطأ في الخادم', 500, null, null, { code: 'SERVER_ERROR', requestId: ID }), 'تعذر'); });
    await act(async () => { fireEvent.click(screen.getByText('التفاصيل')); });
    await screen.findByText('انسخ الرقم'); // the dialog's code loads on demand (Round C.7), then renders
  };

  it('shows the failed request id and copies it', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await open();
    expect(screen.getByText(ID)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByText('انسخ الرقم')); });
    expect(writeText).toHaveBeenCalledWith(ID);
  });

  it('copy falls back to execCommand when the clipboard API is missing', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    document.execCommand = vi.fn(() => true);
    await open();
    await act(async () => { fireEvent.click(screen.getByText('انسخ الرقم')); });
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(screen.getByText('نُسخ')).toBeTruthy();
  });

  it('أرسل إلى الدعم opens WhatsApp with exactly reference, version, platform and time', async () => {
    await open();
    const href = screen.getByText('أرسل إلى الدعم').closest('a').getAttribute('href');
    expect(href.startsWith('https://wa.me/249911111111?text=')).toBe(true);
    const text = decodeURIComponent(href.split('?text=')[1]);
    const lines = text.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(`الرقم المرجعي: ${ID}`);
    expect(lines[1]).toMatch(/^إصدار التطبيق: \S+$/);
    expect(lines[2]).toBe('المنصة: web');
    expect(lines[3]).toMatch(/^الوقت: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+02:00$/);
  });

  it('the support button is hidden without a shop number', async () => {
    config = { whatsapp_number: '' };
    await open();
    expect(screen.queryByText('أرسل إلى الدعم')).toBeNull();
    expect(screen.getByText('انسخ الرقم')).toBeTruthy();
  });
});
