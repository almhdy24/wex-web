import { useCallback, useEffect, useState } from 'react';
import { fieldErrors } from '../api/errorMapper';

/** The API's 422 text for a marketing phrase the shop may not use (docs/copy/banned_phrases.txt on the server). */
export const BANNED_PHRASE_PREFIX = 'هذه العبارة غير مسموحة في النصوص التسويقية';

/**
 * Field messages of a failed save as { field: message }, plus `_form` when the server rejected a banned
 * phrase without naming a field. Returns {} for failures that belong in a toast (network, 5xx, 401).
 */
export function serverFieldMessages(err) {
  if (!err || (err.status && err.status !== 422 && err.status !== 400)) return {};
  const out = fieldErrors(err);
  if (Object.keys(out).length === 0 && typeof err.message === 'string' && err.message.startsWith(BANNED_PHRASE_PREFIX)) {
    out._form = err.message;
  }
  return out;
}

/**
 * Inline server validation for admin forms. `capture(err)` stores the messages and returns true when there
 * were any (the caller then skips the toast); messages clear when `watch` (the form state) changes.
 */
export default function useServerErrors(watch) {
  const [errors, setErrors] = useState({});
  const capture = useCallback((err) => {
    const found = serverFieldMessages(err);
    setErrors(found);
    return Object.keys(found).length > 0;
  }, []);
  const reset = useCallback(() => setErrors({}), []);
  useEffect(() => {
    setErrors((prev) => (Object.keys(prev).length ? {} : prev));
  }, [watch]);
  return { errors, capture, reset };
}
