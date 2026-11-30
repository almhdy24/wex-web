import { describeApiError } from '../api/errorMapper';

/** Copies text; resolves false when the clipboard is unavailable or denied. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Toast payload for an API failure. Server/5xx failures with a request id get a detail line and a
 * 'نسخ رقم المرجع' action so support can find the log entry.
 */
export function buildApiErrorToast(error, fallback, copy = copyText) {
  const info = describeApiError(error, fallback);
  const payload = { type: 'error', title: info.message, dedupeKey: `api::${info.code || info.status}::${info.message}` };
  if (info.showReference) {
    payload.detail = `رقم المرجع: ${info.requestId}`;
    payload.action = { label: 'نسخ رقم المرجع', onClick: () => copy(info.requestId) };
  }
  return payload;
}
