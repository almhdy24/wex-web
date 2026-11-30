import { api } from './client';

/**
 * Account deletion and data rights (wex-api Phase 1.5). Deletion is scheduled, never immediate:
 * GET /me returns deletion_scheduled_at while a request is pending.
 */
export const accountApi = {
  /** Signed-in: mails a 6-digit code to the account email. */
  requestDeletionCode() {
    return api.post('/account/deletion-code', {});
  },

  /** Signed-in: re-authenticates with the mailed code or a Google id_token, then schedules the deletion. */
  requestDeletion({ code, idToken }) {
    const body = idToken ? { id_token: idToken } : { code };
    return api.delete('/account/request-deletion', { body: JSON.stringify(body) });
  },

  /** 409 when nothing is pending. */
  cancelDeletion() {
    return api.post('/account/cancel-deletion', {});
  },

  /** Own data as JSON (throttled 5/hour). */
  exportData() {
    return api.get('/account/export');
  },

  /** Signed out. The answer is the same for known and unknown emails. */
  publicDeletionRequest(email) {
    return api.post('/account/deletion-request', { email });
  },

  /** Signed out. A wrong code and an unknown email fail the same way (422 fields.code). */
  publicDeletionConfirm({ email, code }) {
    return api.post('/account/deletion-request/confirm', { email, code });
  },
};
