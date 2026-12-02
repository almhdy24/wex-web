import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiClient, ApiError, setOnAuthFailed, _resetRefreshState } from '../api/client';
import { mapApiError, describeApiError, parseErrorBody, fieldErrors } from '../api/errorMapper';
import { errorMapper } from '../utils/errorMapper';
import { buildApiErrorToast } from '../utils/apiToast';

const jsonResponse = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers({ 'content-type': 'application/json', ...headers }),
  json: async () => body,
  clone() {
    return jsonResponse(status, body, headers);
  },
});

describe('parseErrorBody', () => {
  it('reads the {error:{...}} contract', () => {
    const p = parseErrorBody({ error: { code: 'VALIDATION_FAILED', message: 'بيانات غير صحيحة', fields: { name: ['مطلوب'] }, request_id: 'req_1' } });
    expect(p).toMatchObject({ code: 'VALIDATION_FAILED', message: 'بيانات غير صحيحة', requestId: 'req_1', fields: { name: ['مطلوب'] } });
  });
  it('still reads legacy {message, errors}', () => {
    const p = parseErrorBody({ success: false, message: 'رسالة', errors: { a: 'x' } });
    expect(p).toMatchObject({ code: null, message: 'رسالة', fields: { a: 'x' } });
  });
  it('falls back to X-Request-Id and Retry-After headers', () => {
    const p = parseErrorBody(null, new Headers({ 'x-request-id': 'abc', 'retry-after': '30' }));
    expect(p.requestId).toBe('abc');
    expect(p.retryAfter).toBe(30);
  });
});

describe('apiClient error contract', () => {
  beforeEach(() => _resetRefreshState());
  afterEach(() => {
    vi.restoreAllMocks();
    setOnAuthFailed(null);
  });

  it('exposes code, fields, requestId, status on ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(422, { error: { code: 'VALIDATION_FAILED', message: 'تحقق من الحقول', fields: { price: ['السعر مطلوب'] }, request_id: 'r9' } })));
    const err = await apiClient('/x', { method: 'POST', body: '{}' }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    // The id the client sent wins over the echoed one (they are the same value in production).
    expect([err.status, err.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect(err.requestId).toMatch(/^[0-9a-f]{32}$/);
    expect(err.fields).toEqual({ price: ['السعر مطلوب'] });
    expect(err.errors).toEqual(err.fields);
    expect(fieldErrors(err)).toEqual({ price: 'السعر مطلوب' });
  });

  it('ACCOUNT_INACTIVE is terminal: no refresh attempt, auth-failed callback fires', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(401, { error: { code: 'ACCOUNT_INACTIVE', message: 'الحساب موقوف' } }));
    vi.stubGlobal('fetch', fetchMock);
    const onFail = vi.fn();
    setOnAuthFailed(onFail);
    const err = await apiClient('/me').catch((e) => e);
    expect(err.code).toBe('ACCOUNT_INACTIVE');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onFail).toHaveBeenCalled();
    expect(describeApiError(err).terminal).toBe(true);
  });

  it('RATE_LIMITED carries Retry-After into the message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(429, { error: { code: 'RATE_LIMITED', message: 'محاولات كثيرة' } }, { 'Retry-After': '12' })));
    const err = await apiClient('/auth/otp', { method: 'POST', body: '{}' }).catch((e) => e);
    expect(err.retryAfter).toBe(12);
    expect(mapApiError(err)).toBe('محاولات كثيرة، أعد المحاولة بعد 12 ثانية');
  });
});

describe('mapping by code', () => {
  it('shows the server message for SERVER_ERROR, never the generic unexpected text', () => {
    const err = new ApiError('تعذر حفظ الجهاز بسبب تحديث قيد التنفيذ', 500, null, null, { code: 'SERVER_ERROR', requestId: 'r1' });
    expect(mapApiError(err)).toBe('تعذر حفظ الجهاز بسبب تحديث قيد التنفيذ');
    expect(errorMapper(err).message).toBe('تعذر حفظ الجهاز بسبب تحديث قيد التنفيذ');
    expect(errorMapper(err).message).not.toContain('غير متوقع');
  });
  it('VALIDATION_FAILED without a message falls back to the first Arabic field error', () => {
    const err = new ApiError('', 422, null, null, { code: 'VALIDATION_FAILED', fields: { name: ['الاسم مطلوب'] } });
    expect(mapApiError(err, 'x')).not.toBe('x');
  });
  it('offers a reference only for server-side failures with a request id', () => {
    const e500 = new ApiError('خطأ', 500, null, null, { code: 'SCHEMA_OUTDATED', requestId: 'r2' });
    const e422 = new ApiError('خطأ', 422, null, null, { code: 'VALIDATION_FAILED', requestId: 'r3' });
    expect(describeApiError(e500).showReference).toBe(true);
    expect(describeApiError(e422).showReference).toBe(false);
  });
  it('5xx toast carries the request id outside the text; 422 carries none; long text falls back', () => {
    const err = new ApiError('خطأ في الخادم', 500, null, null, { code: 'SERVER_ERROR', requestId: 'req_77' });
    const toast = buildApiErrorToast(err, 'تعذر');
    expect(toast.type).toBe('error');
    expect(toast.requestId).toBe('req_77');
    expect(toast.title).not.toContain('req_77');
    expect(toast.detail).toBeUndefined();
    expect(toast.action).toBeUndefined();
    expect(buildApiErrorToast(new ApiError('بيانات', 422, null, null, { code: 'VALIDATION_FAILED', requestId: 'r9' }), 'x').requestId).toBeUndefined();
    const longMsg = 'هذه رسالة طويلة جدا '.repeat(6);
    expect(buildApiErrorToast(new ApiError(longMsg, 500, null, null, { code: 'SERVER_ERROR' }), 'تعذر الحفظ').title).toBe('تعذر الحفظ');
  });
});
