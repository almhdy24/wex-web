/**
 * The single Wex API error mapper (src/utils/errorMapper.js re-exports this file).
 *
 * Contract (wex-api): {error:{code,message,fields,request_id}} with legacy {message,errors} still accepted.
 * ApiError exposes .code .fields .requestId .status .retryAfter (and .errors as a legacy alias of .fields).
 * Codes: BAD_REQUEST UNAUTHORIZED FORBIDDEN NOT_FOUND CONFLICT PAYLOAD_TOO_LARGE VALIDATION_FAILED
 * RATE_LIMITED SERVER_ERROR SCHEMA_OUTDATED ACCOUNT_INACTIVE.
 */

import { adminErrors } from '../admin/errorHook.js';

export const TERMINAL_AUTH_CODES = ['ACCOUNT_INACTIVE'];
const REFERENCE_CODES = ['SERVER_ERROR', 'SCHEMA_OUTDATED'];

const hasArabic = (s) => typeof s === 'string' && /[\u0600-\u06FF]/.test(s);
const firstString = (v) => (Array.isArray(v) ? firstString(v[0]) : typeof v === 'string' ? v : null);

/**
 * Normalises a response body + headers into the fields ApiError carries.
 * @param {unknown} json parsed body (or null)
 * @param {{get: (name: string) => string|null}|null} headers
 */
export function parseErrorBody(json, headers = null) {
  const body = json && typeof json === 'object' ? json : {};
  const err = body.error && typeof body.error === 'object' ? body.error : null;
  const header = (n) => {
    try {
      return headers?.get?.(n) ?? null;
    } catch {
      return null;
    }
  };
  const retryRaw = header('retry-after');
  const retry = retryRaw !== null && retryRaw !== '' ? Number(retryRaw) : NaN;
  const fields = err?.fields ?? body.errors ?? null;
  return {
    code: (err?.code ?? (typeof body.code === 'string' ? body.code : null)) || null,
    message: (typeof err?.message === 'string' && err.message) || (typeof body.message === 'string' && body.message) || '',
    fields: fields && typeof fields === 'object' ? fields : null,
    requestId: err?.request_id ?? body.request_id ?? header('x-request-id') ?? null,
    retryAfter: Number.isFinite(retry) && retry >= 0 ? retry : null,
  };
}

/** Field errors as { field: arabicMessage } (first message per field). */
export function fieldErrors(error) {
  const f = error?.fields ?? error?.errors;
  if (!f || typeof f !== 'object') return {};
  const out = {};
  Object.entries(f).forEach(([k, v]) => {
    const s = firstString(v);
    if (s) out[k] = s;
  });
  return out;
}

/**
 * Structured view for UI: message, whether a copyable reference id should be offered, terminal auth failure.
 */
export function describeApiError(error, defaultMessage = 'تعذر إتمام العملية المطلوبة', options = {}) {
  const admin = adminErrors();
  if (admin) {
    // admin screens: the admin wording (src/admin/adminErrors.js), reference id always offered, never storefront copy
    const a = admin.describeAdminError(error, { fallback: defaultMessage, labels: options.labels });
    return {
      code: error?.code || null,
      status: error?.status ?? error?.response?.status ?? null,
      message: error && !(error instanceof Error) && typeof error === 'string' ? defaultMessage : a.message,
      fields: fieldErrors(error),
      requestId: a.requestId,
      retryAfter: error?.retryAfter ?? null,
      showReference: Boolean(a.requestId),
      details: a.details,
      kind: a.kind,
      terminal: TERMINAL_AUTH_CODES.includes(error?.code),
    };
  }
  const code = error?.code || null;
  const status = error?.status ?? error?.response?.status ?? null;
  const requestId = error?.requestId || null;
  const serverError = REFERENCE_CODES.includes(code) || (typeof status === 'number' && status >= 500);
  return {
    code,
    status,
    message: mapApiError(error, defaultMessage, options),
    fields: fieldErrors(error),
    requestId,
    retryAfter: error?.retryAfter ?? null,
    showReference: Boolean(requestId) && serverError,
    terminal: TERMINAL_AUTH_CODES.includes(code),
  };
}

/**
 * @param {object} [options] {context: 'upload' | 'order'} picks status copy that only makes sense there
 *   (image-file wording for uploads, price-lock wording for orders); without it the copy stays neutral.
 */
export function mapApiError(error, defaultMessage = 'تعذر إتمام العملية المطلوبة', options = {}) {
  const context = options?.context || null;
  if (!error) {
    return defaultMessage;
  }
  if (adminErrors() && typeof error === 'object') {
    return adminErrors().describeAdminError(error, { fallback: defaultMessage }).message;
  }

  // Non-ApiError (native TypeError, ReferenceError, etc.)
  const isApiError = Boolean(
    error.name === 'ApiError' ||
    error.isApiError === true ||
    typeof error.status === 'number' ||
    typeof error.statusCode === 'number' ||
    typeof error.response?.status === 'number'
  );

  if (error instanceof Error && !isApiError) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('[mapApiError] Non-ApiError caught:', error);
    }
    return 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً';
  }

  // If already string
  if (typeof error === 'string') {
    if (/is not a function|undefined|null|NaN|\[object|Failed to fetch|Network Error/i.test(error)) {
      return defaultMessage;
    }
    return error;
  }

  const status = error.status ?? error.response?.status;
  const serverMsg = error.response?.data?.message || error.message;

  // Contract codes first; a known server message always wins over generic copy.
  switch (error.code) {
    case 'VALIDATION_FAILED': {
      if (hasArabic(serverMsg)) return serverMsg;
      const first = Object.values(fieldErrors(error))[0];
      return first && hasArabic(first) ? first : 'راجع الحقول المحددة';
    }
    case 'ACCOUNT_INACTIVE':
      return hasArabic(serverMsg) ? serverMsg : 'الحساب غير نشط، اتصل بالمحل';
    case 'RATE_LIMITED': {
      const base = hasArabic(serverMsg) ? serverMsg : 'تجاوزت الحد المسموح من المحاولات';
      return error.retryAfter ? `${base}، أعد المحاولة بعد ${Math.ceil(error.retryAfter)} ثانية` : base;
    }
    default:
      break;
  }

  // Filter raw JS text
  if (serverMsg && /is not a function|undefined|null|NaN|\[object|Failed to fetch|Network Error/i.test(serverMsg)) {
    return defaultMessage;
  }

  // If server returned an Arabic message, prioritize it
  if (serverMsg && /[\u0600-\u06FF]/.test(serverMsg)) {
    return serverMsg;
  }

  // Map by HTTP status code
  switch (status) {
    case 401:
      return 'انتهت صلاحية الجلسة. سجّل الدخول مجدداً';
    case 403:
      return 'لا تملك صلاحية الوصول إلى هذا الطلب';
    case 404:
      return 'العنصر المطلوب غير موجود';
    case 409:
      return context === 'order' ? 'انتهت مهلة تثبيت السعر لهذا الطلب' : 'يوجد تعارض مع بيانات محفوظة';
    case 413:
      return 'حجم الملف أكبر من المسموح، صغّر الصورة وحاول مرة أخرى';
    case 422:
      return context === 'upload' ? 'الملف المرفق ليس صورة صالحة. ارفع صورة بصيغة JPG أو PNG أو WebP' : 'راجع الحقول المحددة';
    case 429:
      return 'تجاوزت الحد المسموح من المحاولات';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'حدث خطأ في الخادم. أعد المحاولة لاحقاً';
    case 0:
      return 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت';
    default:
      return defaultMessage;
  }
}

const ERROR_DEFINITIONS = {
  0: {
    code: 'NETWORK_ERROR',
    title: 'تعذر الاتصال بالخادم',
    message: 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت',
    retryable: true,
    retryHint: 'تحقق من اتصال الإنترنت وحاول مرة أخرى',
  },
  400: {
    code: 'BAD_REQUEST',
    title: 'طلب غير صالح',
    message: 'البيانات المرسلة غير صحيحة. راجع المدخلات',
    retryable: false,
    retryHint: 'تأكد من صحة البيانات وحاول مجدداً',
  },
  401: {
    code: 'UNAUTHORIZED',
    title: 'انتهت صلاحية الجلسة',
    message: 'انتهت صلاحية الجلسة. سجّل الدخول مجدداً',
    retryable: false,
    retryHint: 'سجل الدخول للمتابعة',
  },
  403: {
    code: 'FORBIDDEN',
    title: 'غير مصرح بالوصول',
    message: 'ليس لديك صلاحية للوصول إلى هذه الصفحة أو تنفيذ هذا الإجراء',
    retryable: false,
    retryHint: 'تواصل مع إدارة المتجر إذا كنت تعتقد أن هذا خطأ',
  },
  404: {
    code: 'NOT_FOUND',
    title: 'العنصر غير موجود',
    message: 'العنصر المطلوب غير موجود أو ربما تم نقله',
    retryable: false,
    retryHint: 'تأكد من الرابط أو عد إلى الصفحة السابقة',
  },
  408: {
    code: 'REQUEST_TIMEOUT',
    title: 'انتهت مهلة الطلب',
    message: 'استغرق الطلب وقتاً أطول من المتوقع للوصول إلى الخادم',
    retryable: true,
    retryHint: 'أعد المحاولة بعد قليل',
  },
  409: {
    code: 'CONFLICT',
    title: 'تعارض في البيانات',
    message: 'تعارضت العملية مع بيانات مسجلة مسبقاً',
    retryable: false,
    retryHint: 'أعد تحميل الصفحة أو راجع البيانات ثم حاول مرة أخرى',
  },
  413: {
    code: 'PAYLOAD_TOO_LARGE',
    title: 'حجم الملف كبير جداً',
    message: 'حجم الملف المرفوع يتجاوز الحد المسموح به',
    retryable: false,
    retryHint: 'اختر صورة بحجم أصغر وحاول مرة أخرى',
  },
  422: {
    code: 'UNPROCESSABLE_ENTITY',
    title: 'خطأ في التحقق من البيانات',
    message: 'راجع الحقول المطلوبة وتأكد من صحة المدخلات',
    retryable: false,
    retryHint: 'أكمل جميع الحقول المطلوبة بشكل صحيح',
  },
  429: {
    code: 'TOO_MANY_REQUESTS',
    title: 'طلبات كثيرة جداً',
    message: 'أُرسلت طلبات كثيرة في وقت قصير',
    retryable: true,
    retryHint: 'انتظر دقيقة واحدة قبل المحاولة مرة أخرى',
  },
  500: {
    code: 'INTERNAL_SERVER_ERROR',
    title: 'خطأ داخلي في الخادم',
    message: 'حدث خطأ في الخادم أثناء معالجة الطلب، نعمل على معالجته',
    retryable: true,
    retryHint: 'انتظر ثم حاول بعد قليل',
  },
  502: {
    code: 'BAD_GATEWAY',
    title: 'الخدمة غير متاحة مؤقتًا',
    message: 'الخادم غير قادر على الاستجابة مؤقتاً',
    retryable: true,
    retryHint: 'أعد المحاولة بعد لحظات',
  },
  503: {
    code: 'SERVICE_UNAVAILABLE',
    title: 'الخدمة غير متوفرة',
    message: 'الخدمة متوقفة مؤقتاً لأعمال الصيانة والتحديث',
    retryable: true,
    retryHint: 'أعد المحاولة بعد قليل',
  },
  504: {
    code: 'GATEWAY_TIMEOUT',
    title: 'انتهت مهلة استجابة الخادم',
    message: 'استغرق الخادم وقتاً أطول من المعتاد للاستجابة',
    retryable: true,
    retryHint: 'تحقق من اتصالك وحاول مرة أخرى',
  },
};

const DEFAULT_ERROR = {
  code: 'UNKNOWN_ERROR',
  title: 'حدث خطأ غير متوقع',
  message: 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً',
  retryable: true,
  retryHint: 'أعد المحاولة لاحقًا أو اتصل بالمحل',
};

/**
 * Extract status code from various error input types
 */
function extractStatusCode(input) {
  if (typeof input === 'number') {
    return input;
  }
  if (!input) {
    return null;
  }
  if (typeof input.status === 'number') {
    return input.status;
  }
  if (typeof input.statusCode === 'number') {
    return input.statusCode;
  }
  if (typeof input.response?.status === 'number') {
    return input.response.status;
  }
  if (input.name === 'TypeError' && String(input.message).toLowerCase().includes('fetch')) {
    return 0; // Network fetch error
  }
  return null;
}

/**
 * Maps an error or HTTP status code to structured Arabic messaging
 * @param {number|Error|object|string} error
 * @returns {{ status: number, code: string, title: string, message: string, retryable: boolean, retryHint: string, toString: () => string }}
 */
export function errorMapper(error) {
  // Check if non-ApiError (native JS TypeError, ReferenceError, etc.)
  const isNetworkFetchError = Boolean(
    error &&
    (error.name === 'TypeError' || error.name === 'FetchError') &&
    String(error.message).toLowerCase().includes('fetch')
  );

  const isApiError = Boolean(
    error && (
      isNetworkFetchError ||
      error.name === 'ApiError' ||
      error.isApiError === true ||
      typeof error.status === 'number' ||
      typeof error.statusCode === 'number' ||
      typeof error.response?.status === 'number'
    )
  );

  if (error instanceof Error && !isApiError) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('[ErrorMapper] Non-ApiError caught:', error);
    }
    return {
      status: 500,
      code: 'UNEXPECTED_ERROR',
      title: 'حدث خطأ غير متوقع',
      message: 'حدث خطأ غير متوقع. أعد المحاولة لاحقاً',
      retryable: true,
      retryHint: 'أعد المحاولة لاحقاً أو أعد تحميل الصفحة',
      toString() {
        return this.message;
      },
    };
  }

  const status = extractStatusCode(error);
  const matched = status !== null && ERROR_DEFINITIONS[status] ? ERROR_DEFINITIONS[status] : null;

  // Custom message override if provided by backend or ApiError
  let customMessage = error && typeof error === 'object' && typeof error.message === 'string' && error.message.trim() && !error.message.startsWith('HTTP ') && !error.message.includes('fetch')
    ? error.message
    : null;

  // Filter out any raw JS error messages that may have slipped into an ApiError
  if (customMessage && /is not a function|undefined|null|NaN|\[object|Failed to fetch|Network Error/i.test(customMessage)) {
    customMessage = DEFAULT_ERROR.message;
  }

  const result = {
    status: status !== null ? status : (error && typeof error === 'object' && error.status) || 500,
    code: matched ? matched.code : DEFAULT_ERROR.code,
    title: matched ? matched.title : DEFAULT_ERROR.title,
    message: customMessage || (matched ? matched.message : DEFAULT_ERROR.message),
    retryable: matched ? matched.retryable : DEFAULT_ERROR.retryable,
    retryHint: matched ? matched.retryHint : DEFAULT_ERROR.retryHint,
    toString() {
      return this.message;
    },
  };

  if (error && typeof error === 'object') {
    if (error.code) result.code = error.code;
    result.requestId = error.requestId || null;
    result.fields = fieldErrors(error);
  }
  return result;
}

/**
 * Convenience helper returning just the friendly Arabic message string
 */
export function getErrorMessage(error) {
  return errorMapper(error).message;
}

export default errorMapper;
