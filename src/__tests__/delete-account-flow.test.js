import { describe, it, expect } from 'vitest';
import { deletionReducer as r, initialDeletionState, normalizeDeletionCode, isDeletionCode } from '../utils/deletionFlow';
import { buildExportBlob, exportFileName, downloadExport } from '../utils/accountExport';

const run = (state, ...actions) => actions.reduce((s, a) => r(s, a), state);

describe('delete-account state machine', () => {
  it('happy path: code -> submit -> scheduled -> cancel', () => {
    let s = initialDeletionState();
    s = run(s, { type: 'REQUEST_CODE' }, { type: 'CODE_SENT', now: 1000 });
    expect(s.status).toBe('awaiting_code');
    s = run(s, { type: 'SUBMIT' }, { type: 'SCHEDULED', scheduledAt: '2026-12-14T00:00:00Z' });
    expect(s).toMatchObject({ status: 'scheduled', scheduledAt: '2026-12-14T00:00:00Z' });
    s = run(s, { type: 'CANCEL' }, { type: 'CANCELLED' });
    expect(s.status).toBe('idle');
  });
  it('wrong code returns to awaiting_code with the error; resend is throttled', () => {
    let s = run(initialDeletionState(), { type: 'REQUEST_CODE' }, { type: 'CODE_SENT', now: 0 }, { type: 'SUBMIT' }, { type: 'SUBMIT_FAILED', error: 'الرمز غير صحيح' });
    expect(s).toMatchObject({ status: 'awaiting_code', error: 'الرمز غير صحيح' });
    expect(r(s, { type: 'REQUEST_CODE', now: 1000 }).status).toBe('awaiting_code');
    expect(r(s, { type: 'REQUEST_CODE', now: 61000 }).status).toBe('sending_code');
  });
  it('ignores impossible transitions', () => {
    const s = initialDeletionState();
    expect(r(s, { type: 'SCHEDULED' })).toBe(s);
    expect(r(s, { type: 'CANCEL' })).toBe(s);
  });
  it('failed cancel stays scheduled; SYNC follows /me', () => {
    const s = initialDeletionState('2026-12-14T00:00:00Z');
    expect(run(s, { type: 'CANCEL' }, { type: 'CANCEL_FAILED', error: 'x' }).status).toBe('scheduled');
    expect(r(s, { type: 'SYNC', scheduledAt: null }).status).toBe('idle');
    expect(r(initialDeletionState(), { type: 'SYNC', scheduledAt: '2026-12-14' }).status).toBe('scheduled');
  });
  it('code normalisation accepts Arabic digits', () => {
    expect(normalizeDeletionCode('١٢٣-456789')).toBe('123456');
    expect(isDeletionCode('123456')).toBe(true);
    expect(isDeletionCode('12345')).toBe(false);
  });
});

describe('export blob builder', () => {
  it('builds a JSON blob and dated filename', async () => {
    const { blob, filename, bytes } = buildExportBlob({ profile: { name: 'أحمد' } }, new Date('2026-11-30T10:00:00Z'));
    expect(filename).toBe('wex-account-data-2026-11-30.json');
    expect(blob.type).toContain('application/json');
    expect(bytes).toBe(blob.size);
    expect(JSON.parse(await blob.text()).profile.name).toBe('أحمد');
    expect(exportFileName(new Date('2027-01-02T00:00:00Z'))).toContain('2027-01-02');
  });
  it('downloads via a temporary anchor and revokes the URL', () => {
    const calls = [];
    const doc = { createElement: () => ({ click: () => calls.push('click') }), body: { appendChild: () => {}, removeChild: () => {} } };
    const urlApi = { createObjectURL: () => 'blob:x', revokeObjectURL: (u) => calls.push(`revoke:${u}`) };
    expect(downloadExport(buildExportBlob({}), doc, urlApi)).toBe(true);
    expect(calls[0]).toBe('click');
    expect(downloadExport(buildExportBlob({}), null, null)).toBe(false);
  });
});
