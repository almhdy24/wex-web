// @vitest-environment jsdom
// Admin error mapping (src/admin/adminErrors.js), separate from the storefront mapper: plain "what happened / what to do",
// the reference id always offered with a copy button, a details line (method, path, status), and no storefront phrase.
import React from 'react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describeAdminError, adminErrorKind, STOREFRONT_PHRASES } from '../admin/adminErrors';
import { describeApiError, mapApiError } from '../api/errorMapper';
import { apiClient, ApiError } from '../api/client';
import AdminErrorNote from '../admin/AdminErrorNote';

const ROUTE_404 = 'الرابط المطلوب غير موجود. عد إلى الصفحة الرئيسية للمتجر.';
const STOREFRONT = new RegExp(STOREFRONT_PHRASES.join('|'));
const err = (status, meta = {}, message = '') => Object.assign(new ApiError(message, status, null, null, { requestId: 'abc123', ...meta }), { method: 'POST', path: '/admin/spec-fields/12/options', serverMessage: message });

const go = (path) => window.history.pushState({}, '', path);
afterEach(() => { cleanup(); go('/'); vi.unstubAllGlobals(); });

describe('admin error table', () => {
  const cases = [
    ['offline', err(0, { code: 'OFFLINE' }), /غير متصل بالإنترنت/],
    ['network', err(0, { code: 'NETWORK_ERROR' }), /تعذر الوصول إلى الخادم/],
    ['timeout', err(0, { code: 'TIMEOUT' }), /لم يرد الخادم في الوقت المحدد/],
    ['route_missing', err(404, { code: 'NOT_FOUND' }, ROUTE_404), /غير موجود على الخادم الحالي.*تحديث ملفات الـ API/],
    ['not_found', err(404, { code: 'NOT_FOUND' }, 'المنتج غير موجود.'), /المنتج غير موجود/],
    ['validation', err(422, { code: 'VALIDATION_FAILED', fields: { 'spec_data.os': 'اختر قيمة من القائمة: نظام التشغيل' } }), /رفض الخادم قيمة نظام التشغيل/],
    ['server', err(500, { code: 'SERVER_ERROR' }), /خطأ في الخادم.*رقم المرجع/],
  ];
  it.each(cases)('%s: plain Arabic, reference id, details, no storefront wording', (kind, e, re) => {
    const d = describeAdminError(e, { labels: (k) => (k === 'spec_data.os' ? 'نظام التشغيل' : undefined) });
    expect(d.kind).toBe(kind);
    expect(d.message).toMatch(re);
    expect(d.message).not.toMatch(STOREFRONT);
    expect(d.requestId).toBe('abc123');
    expect(d.details).toMatch(/^POST \/admin\/spec-fields\/12\/options · /);
  });
  it('a 404 is never labelled a connection problem, and status 0 never a 404', () => {
    expect(adminErrorKind(err(404, {}, ROUTE_404))).toBe('route_missing');
    expect(adminErrorKind(err(0))).toBe('network');
    expect(adminErrorKind(err(504))).toBe('timeout');
    expect(adminErrorKind(err(502))).toBe('server');
  });
  it('no answer at all: the details say so', () => {
    expect(describeAdminError(err(0, { code: 'TIMEOUT' })).details).toMatch(/انتهت المهلة$/);
    expect(describeAdminError(err(0, { code: 'NETWORK_ERROR' })).details).toMatch(/بلا رد$/);
  });
});

describe('the storefront mapper delegates on admin screens', () => {
  it('describeApiError / mapApiError under /admin: admin wording and the reference id always offered', () => {
    go('/admin/products/5/edit');
    const d = describeApiError(err(404, { code: 'NOT_FOUND' }, ROUTE_404), 'تعذر');
    expect(d.message).not.toMatch(STOREFRONT);
    expect(d.message).toMatch(/تحديث ملفات الـ API/);
    expect(d.showReference).toBe(true);
    expect(mapApiError(err(404, {}, ROUTE_404))).not.toMatch(STOREFRONT);
  });
  it('the storefront keeps its own mapper (unchanged outside /admin)', () => {
    go('/products');
    expect(describeApiError(err(500, { code: 'SERVER_ERROR' })).showReference).toBe(true);
    expect(describeApiError(err(404, {}, 'المنتج غير موجود.')).details).toBeUndefined();
  });
});

describe('client: request facts, admin message, timeout', () => {
  const json = (status, body, headers = {}) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }));
  beforeEach(() => go('/admin/products/new'));

  it('a route 404 in the admin carries method, path, status, the sent request id, and admin wording', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json(404, { success: false, message: ROUTE_404, error: { code: 'NOT_FOUND', message: ROUTE_404 } })));
    const e = await apiClient('/admin/spec-fields/undefined/options', { method: 'POST', body: '{}' }).catch((x) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ status: 404, method: 'POST', path: '/admin/spec-fields/undefined/options' });
    expect(e.requestId).toBeTruthy();
    expect(e.message).not.toMatch(STOREFRONT);
    expect(e.serverMessage).toBe(ROUTE_404);
  });
  it('an HTML 5xx page (no JSON) is a server error, not a connection error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }))));
    const e = await apiClient('/admin/products', { method: 'GET' }).catch((x) => x);
    expect(adminErrorKind(e)).toBe('server');
  });
  it('timeoutMs aborts and reports TIMEOUT (never "offline")', async () => {
    vi.stubGlobal('fetch', vi.fn((_u, o) => new Promise((_r, rej) => o.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))))));
    const e = await apiClient('/admin/x', { method: 'POST', body: '{}', timeoutMs: 20 }).catch((x) => x);
    expect(e).toMatchObject({ code: 'TIMEOUT', status: 0 });
    expect(adminErrorKind(e)).toBe('timeout');
  });
});

describe('AdminErrorNote', () => {
  it('shows the reference id with a copy button and an optional details line', () => {
    const onCopy = vi.fn();
    render(<AdminErrorNote error={describeAdminError(err(500, { code: 'SERVER_ERROR' }))} onCopy={onCopy} />);
    expect(screen.getByRole('alert').textContent).toContain('abc123');
    fireEvent.click(screen.getByRole('button', { name: 'نسخ رقم المرجع' }));
    expect(onCopy).toHaveBeenCalledWith('abc123');
    expect(screen.queryByText(/POST \/admin/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'التفاصيل' }));
    expect(screen.getByText('POST /admin/spec-fields/12/options · 500')).toBeTruthy();
  });
});

describe('proof: no storefront wording can reach the admin', () => {
  const ROOT = resolve(__dirname, '..');
  const files = (dir) => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(jsx?|tsx?)$/.test(n) ? [p] : [];
  });
  it('admin sources contain none of the storefront phrases (the list itself excepted)', () => {
    const hits = ['pages/admin', 'components/admin', 'admin', 'features/orders'].flatMap((d) => files(join(ROOT, d)))
      .filter((f) => !f.endsWith('adminErrors.js'))
      .filter((f) => STOREFRONT.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(ROOT.length + 1));
    expect(hits).toEqual([]);
  });
  it('every ApiError leaves apiClient through finishError (admin wording) and InlineAddOption has no error path', () => {
    const client = readFileSync(join(ROOT, 'api/client.js'), 'utf8');
    expect(client).toMatch(/throw finishError\(error, method, endpoint\)/);
    const inline = readFileSync(join(ROOT, 'components/admin/InlineAddOption.jsx'), 'utf8');
    expect(inline).not.toMatch(/uiErrorText|role="alert"|addError/);
  });
});
