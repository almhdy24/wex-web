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
  const map = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  return String(input ?? '').replace(/[٠-٩]/g, (d) => map[d]).replace(/\D/g, '').slice(0, 6);
}

export function isDeletionCode(code) {
  return /^\d{6}$/.test(code);
}
