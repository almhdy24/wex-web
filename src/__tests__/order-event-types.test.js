import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ORDER_EVENT_TYPES, LEGACY_EVENT_TYPES, ORDER_STATUS_KEYS, LEGACY_STATUS_KEYS, EVENT_TYPE_META, ORDER_STATUS_META,
  eventMeta, statusMeta, resetEventTypeWarnings,
} from '../features/orders/eventTypes';
import { buildTimelineRows, actorLabel } from '../features/orders/timelineView';
import { ORDER_STATUSES } from '../utils/orderState';

const PHP = path.resolve(process.cwd(), '../wex-api/app/Libraries/OrderEventTypes.php');
const hasPhp = fs.existsSync(PHP);
const src = hasPhp ? fs.readFileSync(PHP, 'utf8') : '';
const block = (name) => (src.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`)) || [])[1] || '';
const constants = () => Object.fromEntries([...src.matchAll(/public const ([A-Z_]+)\s*=\s*'([a-z_]+)';/g)].map((m) => [m[1], m[2]]));

const OWNER_LABELS = {
  order_created: 'طلب جديد', price_locked: 'تثبيت السعر', transfer_uploaded: 'إشعار تحويل', transfer_approved: 'اعتماد التحويل',
  transfer_rejected: 'رفض التحويل', preparing: 'قيد التجهيز', ready_for_pickup: 'جاهز للاستلام', out_for_delivery: 'قيد التوصيل',
  delivered: 'تم التسليم', cancelled: 'ملغي', expired: 'انتهت مهلة الطلب', note_added: 'ملاحظة داخلية',
};

describe('event type map', () => {
  beforeEach(() => { resetEventTypeWarnings(); vi.restoreAllMocks(); });

  it('labels every canonical type with label, icon and color, and never says غير محدد', () => {
    for (const t of ORDER_EVENT_TYPES) {
      const m = eventMeta(t);
      expect(m.unknown, t).toBeUndefined();
      expect(m.label, t).toBeTruthy();
      expect(m.label, t).not.toContain('غير محدد');
      expect(m.icon, t).toBeTruthy();
      expect(m.color, t).toBeTruthy();
    }
  });
  it('uses the owner wording', () => {
    for (const [t, l] of Object.entries(OWNER_LABELS)) expect(eventMeta(t).label).toBe(l);
  });
  it('labels every order status, including the legacy names', () => {
    const all = [...new Set([...ORDER_STATUS_KEYS, ...LEGACY_STATUS_KEYS, ...Object.values(ORDER_STATUSES)])];
    for (const s of all) {
      const m = statusMeta(s);
      expect(m.unknown, s).toBeUndefined();
      expect(m.label, s).not.toContain('غير محدد');
    }
    expect(ORDER_STATUS_KEYS.sort()).toEqual(Object.values(ORDER_STATUSES).sort());
  });
  it('stored legacy names resolve to a labelled canonical type', () => {
    for (const [stored, canonical] of Object.entries(LEGACY_EVENT_TYPES)) {
      expect(EVENT_TYPE_META[canonical], stored).toBeTruthy();
      expect(eventMeta(stored).key).toBe(canonical);
    }
  });
  it('unknown type: raw value in a neutral chip, one console.warn, never غير محدد', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = eventMeta('brand_new_type');
    expect(m.label).toBe('brand_new_type');
    expect(m.color).toBe('neutral');
    eventMeta('brand_new_type');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(statusMeta('weird_status').label).toBe('weird_status');
    expect(ORDER_STATUS_META.weird_status).toBeUndefined();
  });

  describe.skipIf(!hasPhp)('mirror of wex-api OrderEventTypes.php', () => {
    it('every API canonical type has a label (fails when the API adds a type)', () => {
      const c = constants();
      const names = [...block('CANONICAL').matchAll(/self::([A-Z_]+)/g)].map((m) => c[m[1]]);
      expect(names.length).toBeGreaterThan(10);
      for (const t of names) expect(EVENT_TYPE_META[t], `API type ${t} has no label`).toBeTruthy();
      expect([...ORDER_EVENT_TYPES].sort()).toEqual([...names].sort());
    });
    it('every API stored name and status mapping is known', () => {
      const c = constants();
      const stored = [...block('LEGACY').matchAll(/self::(STORED_[A-Z_]+)\s*=>\s*self::([A-Z_]+)/g)];
      expect(stored.length).toBeGreaterThan(10);
      for (const [, s, canon] of stored) expect(LEGACY_EVENT_TYPES[c[s]], c[s]).toBe(c[canon]);
      const statuses = [...block('STATUS_TYPE').matchAll(/'([a-z_]+)'\s*=>/g)].map((m) => m[1]);
      expect(statuses.sort()).toEqual([...ORDER_STATUS_KEYS].sort());
    });
  });
});

describe('timeline rows', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const ev = (id, type, at, extra = {}) => ({ id, type, event_type: type, created_at: at, actor_type: 'system', actor_name: null, note: '', ...extra });
  it('newest first, current state highlighted, actor names, relative plus absolute', () => {
    const rows = buildTimelineRows([
      ev(1, 'order_created', '2026-11-28T10:00:00Z', { actor_type: 'customer' }),
      ev(3, 'transfer_approved', '2026-12-01T11:57:00Z', { actor_type: 'staff', actor_name: 'سارة' }),
      ev(2, 'transfer_uploaded', '2026-11-30T09:00:00Z', { actor_type: 'customer' }),
    ], now);
    expect(rows.map((r) => r.key)).toEqual([3, 2, 1]);
    expect(rows.map((r) => r.current)).toEqual([true, false, false]);
    expect(rows[0].relative).toBe('قبل 3 دقائق');
    expect(rows[0].actor).toBe('سارة');
    expect(rows[0].showAbsolute).toBe(false);
    expect(rows[2].actor).toBe('العميل');
    expect(rows[2].showAbsolute).toBe(true);
    expect(rows[2].absolute).toBe('2026-11-28 12:00');
    expect(actorLabel({ actor_type: 'system' })).toBe('النظام');
  });
  it('a rejected transfer shows its reason as the description', () => {
    const [r] = buildTimelineRows([ev(1, 'transfer_rejected', '2026-12-01T11:00:00Z', { note: 'المبلغ غير مطابق' })], now);
    expect(r.description).toBe('المبلغ غير مطابق');
  });
});
