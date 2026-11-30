import { describeApiError } from '../api/errorMapper';

/** Arabic text for any caught error: local validation errors (`.local`) pass through, API errors use the mapper. */
export const uiErrorText = (e, fallback) => (e && e.local && e.message ? e.message : describeApiError(e, fallback).message);
export const localError = (message) => Object.assign(new Error(message), { local: true });
