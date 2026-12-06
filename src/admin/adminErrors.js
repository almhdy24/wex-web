// Admin error wording: separate from the storefront mapper (src/api/errorMapper.js).
// Says what happened and what to do, in plain Arabic, and always carries the reference id (X-Request-Id) and a
// details line (method, path, status). Storefront phrases (store homepage, browse, WhatsApp order) never reach the admin:
// a server message that contains one is replaced, whatever the status.
import { registerAdminErrors } from './errorHook.js';

/** Phrases that belong to the storefront only. Any server text containing one is never shown in the admin. */
export const STOREFRONT_PHRASES = ['الصفحة الرئيسية للمتجر', 'عد إلى الصفحة الرئيسية', 'تابع التصفح', 'اطلب عبر واتساب', 'تصفّح البيانات المحفوظة'];

const hasArabic = (s) => typeof s === 'string' && /[؀-ۿ]/.test(s);
const isStorefront = (s) => typeof s === 'string' && STOREFRONT_PHRASES.some((p) => s.includes(p));
const usable = (s) => hasArabic(s) && !isStorefront(s);
// the route-not-found answer of wex-api (code NOT_FOUND + this wording) means the API route itself is missing
const ROUTE_MISSING = /الرابط المطلوب غير موجود|route_not_found/;

/** True on admin screens (the admin is served under /admin in the same app). */
export function isAdminContext() {
  try {
    return typeof window !== 'undefined' && /^\/admin(\/|$)/.test(window.location?.pathname || '');
  } catch {
    return false;
  }
}

/** Which case an error is. */
export function adminErrorKind(e) {
  if (!e) return 'unknown';
  const status = e.status ?? e.response?.status ?? null;
  if (e.code === 'TIMEOUT' || status === 408 || status === 504) return 'timeout';
  // no answer: which side is at fault is the network line's job (src/net probes), not this message's
  if (e.code === 'OFFLINE') return 'offline';
  if (status === 0 || e.code === 'NETWORK_ERROR') return 'network';
  if (e.code === 'SCHEMA_OUTDATED') return 'schema_outdated';
  if (status === 404) return e.routeMissing || ROUTE_MISSING.test(String(e.serverMessage ?? e.message ?? '')) ? 'route_missing' : 'not_found';
  if (status === 422 || e.code === 'VALIDATION_FAILED') return 'validation';
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 409) return 'conflict';
  if (status === 413) return 'too_large';
  if (status === 429) return 'rate_limited';
  if (typeof status === 'number' && status >= 500) return 'server';
  return 'unknown';
}

const firstFieldText = (fields) => {
  if (!fields || typeof fields !== 'object') return '';
  for (const v of Object.values(fields)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (typeof s === 'string' && usable(s)) return s;
  }
  return '';
};

/**
 * @param {unknown} e ApiError (or anything thrown)
 * @param {{fallback?: string, labels?: (key: string) => string|undefined}} [opts] labels: field key -> its Arabic label
 * @returns {{kind: string, message: string, requestId: string|null, details: string, fields: object}}
 */
export function describeAdminError(e, opts = {}) {
  const fallback = opts.fallback || 'تعذر إكمال العملية. أعد المحاولة';
  const kind = adminErrorKind(e);
  const server = e?.serverMessage ?? e?.response?.data?.message ?? '';
  const fields = (e && (e.fields || e.errors)) || {};
  const fieldKeys = Object.keys(fields);
  let message;
  switch (kind) {
    case 'offline':
      message = 'الهاتف غير متصل بالإنترنت. ما كتبته محفوظ على هذا الجهاز، وتُعاد المحاولة عند عودة الاتصال.';
      break;
    case 'network':
      message = 'تعذر الوصول إلى الخادم. تحقق من الإنترنت، وتُعاد المحاولة تلقائياً.';
      break;
    case 'timeout':
      message = 'لم يرد الخادم في الوقت المحدد. أعد المحاولة بعد قليل.';
      break;
    case 'route_missing':
      message = 'هذا الإجراء غير موجود على الخادم الحالي. يلزم رفع تحديث ملفات الـ API ثم إعادة المحاولة.';
      break;
    case 'not_found':
      message = usable(server) ? server : 'العنصر غير موجود على الخادم، ربما حُذف. حدّث الصفحة ثم أعد المحاولة.';
      break;
    case 'validation': {
      const names = fieldKeys.map((k) => opts.labels?.(k) || null).filter(Boolean);
      const detail = firstFieldText(fields);
      if (names.length) message = `رفض الخادم قيمة ${names.slice(0, 3).join('، ')}${detail ? `: ${detail}` : ''}. صحح الحقل ثم احفظ.`;
      else if (detail) message = `رفض الخادم البيانات: ${detail}`;
      else message = usable(server) ? server : 'رفض الخادم البيانات. راجع الحقول المحددة ثم احفظ.';
      break;
    }
    case 'auth':
      message = 'انتهت جلسة الدخول. سجّل الدخول ثم أعد المحاولة، وما كتبته محفوظ على هذا الجهاز.';
      break;
    case 'forbidden':
      message = usable(server) ? server : 'لا يملك حسابك صلاحية هذا الإجراء.';
      break;
    case 'conflict':
      message = usable(server) ? server : 'تعارض مع بيانات محفوظة على الخادم. حدّث الصفحة ثم أعد المحاولة.';
      break;
    case 'too_large':
      message = 'حجم الملف أكبر من المسموح. صغّر الصورة ثم أعد المحاولة.';
      break;
    case 'rate_limited':
      message = e?.retryAfter ? `محاولات كثيرة متتالية. أعد المحاولة بعد ${Math.ceil(e.retryAfter)} ثانية.` : 'محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.';
      break;
    case 'schema_outdated':
      message = 'تغيّرت قائمة المواصفات على الخادم. أعد تحميل المواصفات ثم احفظ.';
      break;
    case 'server':
      message = 'حدث خطأ في الخادم. أعد المحاولة، وإذا تكرر أرسل رقم المرجع للدعم.';
      break;
    default:
      message = usable(server) ? server : fallback;
  }
  return { kind, message, requestId: e?.requestId || null, details: errorDetails(e), fields };
}

/** "POST /admin/spec-fields/12/options · 404" (or "· بلا رد" when no answer arrived). */
export function errorDetails(e) {
  if (!e || (!e.method && !e.path)) return '';
  const status = e.status ?? null;
  const st = status ? String(status) : e.code === 'TIMEOUT' ? 'انتهت المهلة' : 'بلا رد';
  return `${e.method || 'GET'} ${e.path || ''} · ${st}`.trim();
}

// the API client and the shared mapper use this wording on admin screens (see errorHook.js)
registerAdminErrors({ isAdminContext, describeAdminError });
