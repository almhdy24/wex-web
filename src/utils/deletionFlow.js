/**
 * Account deletion as an explicit state machine (wex-api Phase 1.5).
 *
 *   idle -> (request code | google token) -> awaiting_code -> (submit code) -> scheduled
 *   scheduled -> (cancel) -> idle            deletion_scheduled_at comes from GET /me
 *
 * API: POST /account/deletion-code, DELETE /account/request-deletion {code | id_token},
 *      POST /account/cancel-deletion. The reducer holds no I/O; the component dispatches the results.
 */

export const DELETION_STATES = ['idle', 'sending_code', 'awaiting_code', 'submitting', 'scheduled', 'cancelling'];

/** @typedef {{status: string, error: string|null, scheduledAt: string|null, resendAt: number}} DeletionState */

/** @param {string|null} [scheduledAt] deletion_scheduled_at from /me */
export function initialDeletionState(scheduledAt = null) {
  return { status: scheduledAt ? 'scheduled' : 'idle', error: null, scheduledAt: scheduledAt || null, resendAt: 0 };
}

export const RESEND_SECONDS = 60;

/**
 * @param {DeletionState} state
 * @param {{type: string, error?: string, scheduledAt?: string|null, now?: number}} action
 * @returns {DeletionState}
 */
export function deletionReducer(state, action) {
  switch (action.type) {
    case 'REQUEST_CODE':
      if (state.status !== 'idle' && state.status !== 'awaiting_code') return state;
      if (state.status === 'awaiting_code' && (action.now ?? 0) < state.resendAt) return state;
      return { ...state, status: 'sending_code', error: null };
    case 'CODE_SENT':
      if (state.status !== 'sending_code') return state;
      return { ...state, status: 'awaiting_code', error: null, resendAt: (action.now ?? 0) + RESEND_SECONDS * 1000 };
    case 'CODE_FAILED':
      if (state.status !== 'sending_code') return state;
      return { ...state, status: state.resendAt ? 'awaiting_code' : 'idle', error: action.error || 'تعذر إرسال الرمز، أعد المحاولة.' };
    case 'SUBMIT':
      if (state.status !== 'awaiting_code' && state.status !== 'idle') return state;
      return { ...state, status: 'submitting', error: null };
    case 'SUBMIT_FAILED':
      if (state.status !== 'submitting') return state;
      return { ...state, status: state.resendAt ? 'awaiting_code' : 'idle', error: action.error || 'تعذر تنفيذ الطلب، أعد المحاولة.' };
    case 'SCHEDULED':
      if (state.status !== 'submitting') return state;
      return { ...state, status: 'scheduled', error: null, scheduledAt: action.scheduledAt || state.scheduledAt };
    case 'CANCEL':
      if (state.status !== 'scheduled') return state;
      return { ...state, status: 'cancelling', error: null };
    case 'CANCELLED':
      if (state.status !== 'cancelling') return state;
      return { status: 'idle', error: null, scheduledAt: null, resendAt: 0 };
    case 'CANCEL_FAILED':
      if (state.status !== 'cancelling') return state;
      return { ...state, status: 'scheduled', error: action.error || 'تعذر إلغاء الطلب، أعد المحاولة.' };
    case 'SYNC':
      // /me is the source of truth when the page loads or refreshes.
      if (state.status === 'submitting' || state.status === 'cancelling' || state.status === 'sending_code') return state;
      if (action.scheduledAt) return { ...state, status: 'scheduled', scheduledAt: action.scheduledAt, error: null };
      return state.status === 'scheduled' ? initialDeletionState(null) : state;
    case 'RESET':
      return initialDeletionState(null);
    default:
      return state;
  }
}

/** The six digits as typed: digits only, Latin, at most 6. */
export function normalizeDeletionCode(input) {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const persianIndic = '۰۱۲۳۴۵۶۷۸۹';
  const latin = String(input ?? '').replace(/[٠-٩۰-۹]/g, (d) => String(arabicIndic.includes(d) ? arabicIndic.indexOf(d) : persianIndic.indexOf(d)));
  return latin.replace(/\D/g, '').slice(0, 6);
}

export function isDeletionCode(code) {
  return /^\d{6}$/.test(code);
}

/**
 * Public /delete-account errors. A 4xx always reads the same, whatever the server said, so the page cannot be used
 * to find out which emails have accounts. Server text is shown only for throttling and server failures.
 * @param {{status?: number, message?: string, code?: string}|null} error
 * @param {'email'|'code'} step
 */
export function publicDeletionErrorMessage(error, step, lang = 'ar') {
  const status = error?.status;
  if (lang === 'en') {
    if (status === 429) return 'Too many attempts. Wait a little, then try again.';
    if (status === 0) return 'Could not connect. Check your internet and try again.';
    if (typeof status === 'number' && status >= 500) return 'A server error occurred. Try again shortly.';
    return step === 'code'
      ? 'The code is wrong or has expired. Try again or request a new code.'
      : 'Could not complete the request. Check the email address and try again.';
  }
  if (status === 429) return error?.message || 'تجاوزت الحد المسموح من المحاولات. انتظر قليلًا ثم أعد المحاولة.';
  if (status === 0) return 'تعذر الاتصال. تحقق من الإنترنت ثم أعد المحاولة.';
  if (typeof status === 'number' && status >= 500) return 'حدث خطأ في الخادم. أعد المحاولة بعد قليل.';
  return step === 'code'
    ? 'الرمز غير صحيح أو انتهت صلاحيته. أعد المحاولة أو اطلب رمزًا جديدًا.'
    : 'تعذر إتمام الطلب. تحقق من البريد الإلكتروني وأعد المحاولة.';
}
