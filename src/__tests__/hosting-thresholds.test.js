import { describe, it, expect } from 'vitest';
import {
  diskState, diskMessage, ratioPercent, quotaState, cronIsStale, cronAgeSeconds, cronAgeText, queueRows, clampPercent,
} from '../features/hosting/hostingLogic';

describe('disk thresholds', () => {
  it('warns at 80 and blocks at 90', () => {
    expect(diskState(79.9)).toBe('ok');
    expect(diskState(80)).toBe('warning');
    expect(diskState(89.9)).toBe('warning');
    expect(diskState(90)).toBe('blocked');
    expect(diskState(120)).toBe('blocked');
  });
  it('falls back to the server state only without a percent', () => {
    expect(diskState(undefined, 'warning')).toBe('warning');
    expect(diskState(50, 'blocked')).toBe('ok');
    expect(diskState(undefined, 'weird')).toBe('ok');
  });
  it('has copy for warning and blocked, none for ok', () => {
    expect(diskMessage('ok')).toBe('');
    expect(diskMessage('warning')).toMatch(/تقترب/);
    expect(diskMessage('blocked')).toMatch(/متوقف/);
  });
});

describe('email quota and percent helpers', () => {
  it('computes ratios safely', () => {
    expect(ratioPercent(32, 40)).toBe(80);
    expect(ratioPercent(5, 0)).toBe(0);
    expect(ratioPercent(99, 40)).toBe(100);
    expect(clampPercent(-4)).toBe(0);
    expect(quotaState(36, 40)).toBe('blocked');
    expect(quotaState(8, 40)).toBe('ok');
  });
});

describe('cron staleness', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  it('is stale when never run, flagged by the API, or older than an hour', () => {
    expect(cronIsStale(null, now)).toBe(true);
    expect(cronIsStale({ last_tick_at: null }, now)).toBe(true);
    expect(cronIsStale({ last_tick_at: '2026-12-01T11:58:00Z', stale: true }, now)).toBe(true);
    expect(cronIsStale({ last_tick_at: '2026-12-01T10:30:00Z' }, now)).toBe(true);
    expect(cronIsStale({ last_tick_at: '2026-12-01T11:50:00Z', stale: false }, now)).toBe(false);
  });
  it('words the age', () => {
    expect(cronAgeSeconds('2026-12-01T11:50:00Z', now)).toBe(600);
    expect(cronAgeText(null)).toBe('لم يعمل بعد');
    expect(cronAgeText(600)).toBe('قبل 10 دقيقة');
    expect(cronAgeText(7200)).toBe('قبل 2 ساعة');
  });
  it('lists every queue, defaulting to zero', () => {
    const rows = queueRows({ email_pending: 3 });
    expect(rows).toHaveLength(4);
    expect(rows[0].value).toBe(3);
    expect(rows[3].value).toBe(0);
  });
});
