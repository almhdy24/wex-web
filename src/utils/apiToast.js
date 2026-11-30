import { describeApiError } from '../api/errorMapper';
import { t as copy } from './strings';

/** Copies text; resolves false when the clipboard is unavailable or denied. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const TOAST_MAX_CHARS = 70;

/**
 * Toast payload for an API failure: ONE short sentence (70 characters at most) and, when the server sent a
 * request id, a 'التفاصيل' button that opens a dialog with the copyable id. The id is never part of the
 * toast text. A server message that is too long falls back to the caller's sentence, then to err.generic.
 */
export function buildApiErrorToast(error, fallback) {
  const info = describeApiError(error, fallback);
  const fits = (s) => typeof s === 'string' && s.trim() !== '' && s.length <= TOAST_MAX_CHARS;
  const title = [info.message, fallback].find(fits) || copy('err.generic');
  const payload = { type: 'error', title, dedupeKey: `api::${info.code || info.status}::${title}` };
  const quiet = info.status === 401 || info.status === 422 || info.code === 'VALIDATION_FAILED';
  if (info.requestId && !quiet) payload.requestId = info.requestId;
  return payload;
}
