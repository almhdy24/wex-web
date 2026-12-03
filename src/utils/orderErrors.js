import { describeApiError, fieldErrors } from '../api/errorMapper';
import { t } from './strings';

/** Receipt upload failure -> what happened + what to do (POST /orders/{no}/payment-proof). */
export function uploadErrorMessage(error) {
  const info = describeApiError(error, 'تعذر رفع الإشعار. أعد المحاولة');
  const fields = fieldErrors(error);
  if (info.status === 413) return 'حجم الصورة أكبر من المسموح. اختر صورة أصغر ثم أعد المحاولة.';
  if (info.status === 422) return fields.proof_image || 'الملف ليس صورة صالحة. اختر صورة بصيغة JPG أو PNG أو WebP.';
  if (info.status === 409) return 'انتهت مهلة تثبيت السعر لهذا الطلب. أعد الطلب بالسعر الحالي.';
  if (info.status === 404 || info.status === 403) return 'الطلب غير موجود.';
  if (info.status === 429) return 'محاولات الرفع كثيرة. انتظر بضع دقائق ثم أعد المحاولة.';
  if (info.status === 0 || info.status >= 500) return t('receipt.failed');
  return info.message;
}

/** The API answers 404 for a missing order and 403 for another customer's order: both read as "not found". */
export function isOrderNotFound(error) {
  const s = error?.status;
  return s === 404 || s === 403;
}

/** Same limit the web already uses for refresh-on-focus (docs/HOSTING-LIMITS.md: at most every 60 s). */
export const ORDER_REFRESH_MIN_MS = 60000;

/** @returns {boolean} whether a focus event may trigger a reload */
export function shouldRefreshOnFocus(lastLoadAt, now = Date.now()) {
  return now - lastLoadAt >= ORDER_REFRESH_MIN_MS;
}
