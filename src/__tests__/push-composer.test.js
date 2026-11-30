import { describe, it, expect } from 'vitest';
import { validateBroadcast } from '../features/email/pushComposer';

describe('validateBroadcast', () => {
  it('accepts a normal message and an empty link', () => {
    expect(validateBroadcast({ title: 'وصلت شحنة', body: 'أجهزة جديدة', link: '' })).toEqual({});
    expect(validateBroadcast({ title: 'a', body: 'b', link: '/products' })).toEqual({});
  });
  it('rejects empty, too long and external links', () => {
    expect(validateBroadcast({ title: ' ', body: 'x' }).title).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: '' }).body).toBeTruthy();
    expect(validateBroadcast({ title: 'x'.repeat(121), body: 'x' }).title).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x'.repeat(501) }).body).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x', link: 'https://evil.example' }).link).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x', link: '//evil.example' }).link).toBeTruthy();
  });
});

import { createBroadcastSession, broadcastPayload, broadcastErrorMessage, readDryRun, broadcastConfirmText } from '../features/email/pushComposer';

const counter = () => { let n = 0; return () => `key_${++n}_abcdefgh`; };

describe('broadcast idempotency lifecycle', () => {
  const p1 = broadcastPayload({ title: ' عرض ', body: 'نص كامل', link: '', segment: 'customers' });
  const p2 = broadcastPayload({ title: 'عرض', body: 'نص مختلف', link: '', segment: 'customers' });

  it('normalises the body: trimmed, default link', () => {
    expect(p1).toEqual({ title: 'عرض', body: 'نص كامل', link: '/notifications', segment: 'customers' });
  });

  it('reuses the key for the same body and mints a fresh one per composition', () => {
    const s = createBroadcastSession(counter());
    const k1 = s.begin(p1);
    expect(s.begin(p1)).toBe(k1);
    s.reportSuccess();
    expect(s.begin(p1)).not.toBe(k1);
  });

  it('a definitive failure (422) lets the edited body use a new key', () => {
    const s = createBroadcastSession(counter());
    const k1 = s.begin(p1);
    expect(s.reportError({ status: 422 })).toBe('failed');
    expect(s.begin(p2)).not.toBe(k1);
  });

  it('keeps the key after a timeout or 5xx, because the first send may have gone out', () => {
    const s = createBroadcastSession(counter());
    const k1 = s.begin(p1);
    expect(s.reportError({ status: 504 })).toBe('unknown');
    expect(s.begin(p1)).toBe(k1);
    expect(s.begin(p2)).toBe(k1);
    expect(broadcastErrorMessage('unknown')).toMatch(/لن يُرسَل مرتين/);
  });

  it('409 CONFLICT (still running) keeps the key; 409 IDEMPOTENCY_KEY_REUSED spends it', () => {
    const s = createBroadcastSession(counter());
    const k1 = s.begin(p1);
    expect(s.reportError({ status: 409, code: 'CONFLICT' })).toBe('running');
    expect(s.begin(p1)).toBe(k1);
    expect(s.reportError({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED' })).toBe('reused');
    expect(s.begin(p1)).not.toBe(k1);
    expect(broadcastErrorMessage('running')).toMatch(/قيد التنفيذ/);
    expect(broadcastErrorMessage('reused')).toMatch(/مفتاحها/);
    expect(broadcastErrorMessage('failed')).toBeNull();
  });

  it('keys are 8-64 chars of [A-Za-z0-9_-] by default', () => {
    const k = createBroadcastSession().begin(p1);
    expect(k).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});

describe('dry run preview', () => {
  it('reads targeted_users and push_reachable_users', () => {
    expect(readDryRun({ data: { dry_run: true, segment: 'customers', targeted_users: 120, push_reachable_users: 45 } })).toEqual({ targeted: 120, reachable: 45 });
    expect(readDryRun({ data: {} })).toBeNull();
    expect(readDryRun(undefined)).toBeNull();
  });

  it('the confirm text carries the full body and both counts', () => {
    const body = 'س'.repeat(400);
    const t = broadcastConfirmText({ title: 'عنوان', body, segment: 'customers' }, { targeted: 1200, reachable: 45 });
    expect(t).toContain(body);
    expect(t).toContain('1,200');
    expect(t).toContain('45');
    expect(broadcastConfirmText({ title: 'a', body: 'b', segment: 'all' }, null)).not.toMatch(/سيُحتسب/);
  });
});
