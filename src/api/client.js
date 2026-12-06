/**
 * Wex Technology Central API Client
 *
 * Implements standard envelope unpacking, JWT refresh token rotation with single-flight
 * deduplication, error normalization with Arabic messages, and multipart FormData handling.
 */

import { parseErrorBody, TERMINAL_AUTH_CODES } from './errorMapper';
import { newRequestId, clientHeaders } from '../utils/requestMeta';
import { reportRequestFailure } from '../net/evidence.js';
import { adminErrors } from '../admin/errorHook.js';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

// In-memory access token storage (never stored in localStorage/sessionStorage)
let memoryAccessToken = null;
let refreshPromise = null;
let onAuthFailedCallback = null;
let lastRefreshTime = 0;
let authChannel = null;
let serverTimeOffset = 0;

export function getServerTimeOffset() {
  return serverTimeOffset;
}

function getAuthChannel() {
  if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
    if (!authChannel) {
      try {
        authChannel = new BroadcastChannel('wex-auth');
        authChannel.onmessage = (event) => {
          const msg = event?.data;
          if (msg?.type === 'REFRESH_SUCCESS' && msg?.access_token) {
            memoryAccessToken = msg.access_token;
            lastRefreshTime = msg.timestamp || Date.now();
          } else if (msg?.type === 'LOGOUT') {
            memoryAccessToken = null;
            if (typeof onAuthFailedCallback === 'function') {
              onAuthFailedCallback(401);
            }
          }
        };
      } catch {
        authChannel = null;
      }
    }
  }
  return authChannel;
}

export function broadcastAuthEvent(data) {
  try {
    const ch = getAuthChannel();
    if (ch) {
      ch.postMessage(data);
    }
  } catch {
    // Channel error
  }
}

export function setMemoryAccessToken(token) {
  memoryAccessToken = token;
  if (!token) {
    lastRefreshTime = 0;
  }
}

export function _resetRefreshState() {
  memoryAccessToken = null;
  refreshPromise = null;
  lastRefreshTime = 0;
}

export function getMemoryAccessToken() {
  return memoryAccessToken;
}

export function setOnAuthFailed(callback) {
  onAuthFailedCallback = callback;
}

/**
 * @param {string} message server message when known
 * @param {number} status HTTP status (0 = network)
 * @param {object|null} errors legacy field map (alias of fields)
 * @param {object|null} data
 * @param {{code?: string|null, fields?: object|null, requestId?: string|null, retryAfter?: number|null}} [meta]
 */
export class ApiError extends Error {
  constructor(message, status, errors = null, data = null, meta = {}) {
    super(message || 'حدث خطأ في الاتصال بالخدمة');
    this.name = 'ApiError';
    this.status = status;
    this.code = meta.code || null;
    this.fields = meta.fields || errors || null;
    this.errors = this.fields;
    this.requestId = meta.requestId || null;
    this.retryAfter = meta.retryAfter ?? null;
    this.data = data;
    // request facts for the admin details line (method, path without query) and the raw server wording
    this.method = meta.method || null;
    this.path = meta.path || null;
    this.serverMessage = meta.serverMessage ?? null;
  }
}

const pathOf = (url) => {
  try {
    return new URL(url, 'http://x').pathname.replace(/^\/api\/v1/, '');
  } catch {
    return String(url || '').split('?')[0];
  }
};

/** Request facts on any ApiError, and in the admin the admin wording (never the storefront one) as its message. */
function finishError(err, method, url) {
  if (!(err instanceof ApiError)) return err;
  if (!err.method) err.method = String(method || 'GET').toUpperCase();
  if (!err.path) err.path = pathOf(url);
  if (err.serverMessage === null) err.serverMessage = err.message;
  const admin = adminErrors();
  if (admin) err.message = admin.describeAdminError(err, { fallback: err.message }).message;
  return err;
}

/** Builds an ApiError from a failed response body, supporting the {error:{...}} contract and legacy keys. */
function apiErrorFromBody(json, response, fallbackMessage, sentId = null) {
  const p = parseErrorBody(json, response.headers);
  // The id this client sent is the one the user sees (the server stores the same value).
  if (sentId) p.requestId = sentId;
  return new ApiError(p.message || fallbackMessage, response.status, null, json?.data || null, p);
}

/**
 * Cross-tab lock wrapper using Web Locks API when available with mutex fallback.
 */
async function withCrossTabLock(callback) {
  if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
    return navigator.locks.request('wex-refresh', callback);
  }

  // Fallback: localStorage mutex
  if (typeof localStorage !== 'undefined') {
    const lockKey = 'wex_refresh_lock';
    const now = Date.now();
    const existing = localStorage.getItem(lockKey);
    if (existing && now - Number(existing) < 5000) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    localStorage.setItem(lockKey, String(Date.now()));
    try {
      return await callback();
    } finally {
      localStorage.removeItem(lockKey);
    }
  }

  return callback();
}

/**
 * Executes a token refresh request, sharing the promise across concurrent callers.
 * Web clients use HttpOnly cookie automatically; cross-tab lock prevents double rotation.
 */
export async function performTokenRefresh(optionalRefreshToken = null) {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      return await withCrossTabLock(async () => {
        // If another tab refreshed recently (within 10s), reuse fresh token
        if (memoryAccessToken && Date.now() - lastRefreshTime < 10000) {
          return memoryAccessToken;
        }

        const storageFallback = import.meta.env.VITE_AUTH_STORAGE_FALLBACK === 'true';
        let fallbackToken = null;
        if (storageFallback && typeof localStorage !== 'undefined') {
          fallbackToken = localStorage.getItem('wex_refresh_token_fallback');
        }

        const body = {};
        const tokenToUse = optionalRefreshToken || fallbackToken;
        if (tokenToUse) {
          body.refresh_token = tokenToUse;
        }
        if (storageFallback) {
          body.return_refresh_token = true;
        }

        let response;
        const refreshId = newRequestId();
        try {
          response = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              ...clientHeaders(refreshId),
            },
            body: JSON.stringify(body),
          });
        } catch {
          // Network failure or offline: keep user signed in, do NOT clear session!
          throw new ApiError('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 0, null, null, { requestId: refreshId });
        }

        const envelope = await response.json().catch(() => null);

        // Only definitive 401 unauthenticates the customer
        if (response.status === 401) {
          memoryAccessToken = null;
          if (storageFallback && typeof localStorage !== 'undefined') {
            localStorage.removeItem('wex_refresh_token_fallback');
          }
          if (typeof onAuthFailedCallback === 'function') {
            onAuthFailedCallback(401);
          }
          broadcastAuthEvent({ type: 'LOGOUT' });
          throw apiErrorFromBody(envelope, response, 'انتهت صلاحية جلسة الدخول. سجّل الدخول مجدداً', refreshId);
        }

        // Temporary 5xx server errors or 429 rate limit: preserve session
        if (response.status >= 500 || response.status === 429) {
          throw apiErrorFromBody(envelope, response, 'حدث خطأ مؤقت في الخادم. أعد المحاولة لاحقاً', refreshId);
        }

        if (!response.ok || !envelope?.success) {
          throw apiErrorFromBody(envelope, response, 'تعذر تحديث جلسة الدخول', refreshId);
        }

        const { access_token, refresh_token: newReturnedRefreshToken } = envelope.data;
        memoryAccessToken = access_token;
        lastRefreshTime = Date.now();

        if (storageFallback && newReturnedRefreshToken && typeof localStorage !== 'undefined') {
          localStorage.setItem('wex_refresh_token_fallback', newReturnedRefreshToken);
        }

        broadcastAuthEvent({
          type: 'REFRESH_SUCCESS',
          access_token,
          timestamp: lastRefreshTime,
        });

        return access_token;
      });
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Core HTTP Request Method
 *
 * @param {string} endpoint e.g. '/products' or full URL
 * @param {object} options fetch options
 * @param {boolean} retryOn401 whether this request can retry once on 401
 */
export async function apiClient(endpoint, options = {}, retryOn401 = true) {
  const method = options.method || 'GET';
  try {
    return await apiClientInner(endpoint, options, retryOn401);
  } catch (error) {
    throw finishError(error, method, endpoint);
  }
}

async function apiClientInner(endpoint, options = {}, retryOn401 = true) {
  const isAbsolute = endpoint.startsWith('http://') || endpoint.startsWith('https://');
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = isAbsolute ? endpoint : `${API_BASE_URL}${cleanEndpoint}`;

  const headers = new Headers(options.headers || {});

  // Set Accept header
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  // Handle Content-Type: do NOT set if body is FormData!
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  // Client identity for the error reference lookup: a NEW id per request, shown to the user on failure.
  const requestId = newRequestId();
  Object.entries(clientHeaders(requestId)).forEach(([k, v]) => headers.set(k, v));

  // Attach Bearer token from React memory if available
  const token = memoryAccessToken;
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const credentialsMode = options.withCredentials !== undefined
    ? (options.withCredentials ? 'include' : 'same-origin')
    : (options.credentials || 'include');

  // Optional per-call time limit (timeoutMs): the request is aborted and reported as a timeout, never as offline.
  const { timeoutMs, ...fetchOptions } = options;
  let timer = null;
  let timedOut = false;
  let signal = fetchOptions.signal;
  if (timeoutMs > 0 && typeof AbortController !== 'undefined') {
    const ctl = new AbortController();
    timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeoutMs);
    if (signal) signal.addEventListener?.('abort', () => ctl.abort(), { once: true });
    signal = ctl.signal;
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      ...(signal ? { signal } : {}),
      credentials: credentialsMode,
      headers,
    });

    // Record server-clock offset from responses that cannot have been served from a cache.
    // The service worker serves catalog GETs stale-while-revalidate for hours; their Date
    // header is the original fetch time and would skew the price-lock countdown by hours.
    // The API marks authenticated/mutating responses `Cache-Control: no-store`.
    try {
      const serverDate = response.headers.get('date');
      const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
      if (serverDate && cacheControl.includes('no-store') && !response.headers.get('age')) {
        const serverMs = new Date(serverDate).getTime();
        if (!Number.isNaN(serverMs)) {
          serverTimeOffset = serverMs - Date.now();
        }
      }
    } catch {
      // Ignore header parsing errors
    }

    // ACCOUNT_INACTIVE is terminal: refreshing cannot help, end the session and surface the server message.
    if ((response.status === 401 || response.status === 403) && !url.includes('/auth/refresh')) {
      const peek = typeof response.clone === 'function' ? await response.clone().json().catch(() => null) : null;
      const parsed = parseErrorBody(peek, response.headers);
      if (TERMINAL_AUTH_CODES.includes(parsed.code)) {
        memoryAccessToken = null;
        if (typeof onAuthFailedCallback === 'function') onAuthFailedCallback(response.status);
        broadcastAuthEvent({ type: 'LOGOUT' });
        throw apiErrorFromBody(peek, response, 'الحساب غير نشط، اتصل بالمحل', requestId);
      }
    }

    // Handle 401 Unauthorized for authenticated endpoints
    if (response.status === 401 && retryOn401 && !url.includes('/auth/refresh') && !url.includes('/auth/email/verify')) {
      try {
        const newAccessToken = await performTokenRefresh();
        // Retry once with new access token
        const newHeaders = new Headers(options.headers || {});
        newHeaders.set('Authorization', `Bearer ${newAccessToken}`);
        if (!isFormData && options.body && !newHeaders.has('Content-Type')) {
          newHeaders.set('Content-Type', 'application/json');
        }
        return await apiClient(endpoint, {
          ...options,
          credentials: credentialsMode,
          headers: newHeaders,
        }, false);
      } catch (refreshError) {
        // Only a definitive 401 from /auth/refresh means the session is gone. Offline,
        // 5xx or 429 during refresh must surface as such (performTokenRefresh deliberately
        // keeps the session in those cases), not as "session expired".
        if (refreshError instanceof ApiError && refreshError.status !== 401) {
          throw refreshError;
        }
        throw new ApiError('انتهت صلاحية الجلسة. سجّل الدخول مجدداً', 401);
      }
    }

    // Check for Binary Stream response (e.g. payment receipt images)
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('image/') || contentType.includes('application/octet-stream')) {
      if (!response.ok) {
        throw apiErrorFromBody(null, response, 'تعذر تحميل الصورة المطلوبة', requestId);
      }
      return response.blob();
    }

    // Unpack standard JSON envelope
    let json;
    try {
      json = await response.json();
    } catch {
      if (!response.ok) {
        throw apiErrorFromBody(null, response, 'حدث خطأ في الخادم. أعد المحاولة لاحقاً', requestId);
      }
      return { success: true, data: null, message: '' };
    }

    if (!response.ok || (json && json.success === false)) {
      throw apiErrorFromBody(json, response, response.status >= 500
        ? 'حدث خطأ في الخادم. أعد المحاولة لاحقاً'
        : 'تعذر إتمام العملية المطلوبة', requestId);
    }

    return json;
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (timedOut) throw new ApiError('لم يرد الخادم في الوقت المحدد', 0, null, null, { requestId, code: 'TIMEOUT' });
      throw error;
    }
    if (error instanceof ApiError) {
      throw error;
    }
    // Network failure: only evidence for the network monitor, which probes on its own.
    reportRequestFailure();
    throw new ApiError('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 0, null, null, { requestId, code: 'NETWORK_ERROR' });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Convenience Methods
// In-flight de-duplication for identical GETs (weak networks / data cost): several
// components mounting together (layout, banner, toast) share one request. Only calls
// without an AbortSignal or custom headers are shared, so cancellation stays per-caller.
const inflightGets = new Map();

// Early requests (Round C.7): src/app/prefetch.js asks for a route's public catalog data while the route's JS is
// still downloading. The answer is kept here for WARM_MS so the page that mounts a moment later reuses it instead of
// asking again. Public catalog GETs only (never cart, orders, price locks or anything per user).
const WARM_MS = 15000;
export const PREFETCHABLE = /^\/(products(\/[^/?]+(\/related)?)?|brands|categories|shop|shipping-zones|content\/home-sections|announcements|promotions)(\?|$)/;
const warmGets = new Map();
export function prefetchGet(endpoint) {
  if (!PREFETCHABLE.test(endpoint) || warmGets.has(endpoint)) return;
  const p = apiClient(endpoint, { method: 'GET' });
  warmGets.set(endpoint, p);
  p.catch(() => warmGets.delete(endpoint));
  setTimeout(() => { if (warmGets.get(endpoint) === p) warmGets.delete(endpoint); }, WARM_MS);
}
/** The early answer for `endpoint` while it is warm (every caller in the WARM_MS window shares it: the layout and
 * the page both read /shop). After the window the network is asked again. */
function takeWarm(endpoint) {
  return warmGets.get(endpoint) || null;
}
export function _resetWarm() { warmGets.clear(); }

function dedupedGet(endpoint, options) {
  const warm = takeWarm(endpoint);
  if (warm) return warm;
  if (options?.signal || options?.headers) {
    return apiClient(endpoint, { ...options, method: 'GET' });
  }
  const key = `${memoryAccessToken ? 'auth' : 'anon'} ${endpoint}`;
  const existing = inflightGets.get(key);
  if (existing) return existing;
  const p = apiClient(endpoint, { ...options, method: 'GET' }).finally(() => {
    inflightGets.delete(key);
  });
  inflightGets.set(key, p);
  return p;
}

export const api = {
  get: (endpoint, options) => dedupedGet(endpoint, options),
  post: (endpoint, body, options) =>
    apiClient(endpoint, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  patch: (endpoint, body, options) =>
    apiClient(endpoint, {
      ...options,
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  put: (endpoint, body, options) =>
    apiClient(endpoint, {
      ...options,
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  delete: (endpoint, options) => apiClient(endpoint, { ...options, method: 'DELETE' }),
};

export { mapApiError, describeApiError, fieldErrors } from './errorMapper';
