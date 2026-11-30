import { describe, it, expect } from 'vitest';
import { formatAuditSentence, actorName, parseDetails, actionLabel, auditTone, ACTION_OPTIONS } from '../features/audit/auditLogic';

const u = { user: { name: 'سارة' } };

describe('audit sentences use the real API shapes', () => {
  it('order status change', () => {
    const s = formatAuditSentence({ ...u, action: 'order_status_changed', entity_id: 5, details: { order_number: 'WEX-1', from: 'confirmed', to: 'ready_for_pickup' } });
    expect(s).toBe('سارة غيّر حالة الطلب WEX-1 من «تم التأكيد» إلى «جاهز للاستلام»');
  });
  it('price change in product_updated diff', () => {
    const s = formatAuditSentence({ ...u, action: 'product_updated', entity_id: 9, details: { changes: { price_aed: { from: 100, to: 120 }, updated_at: {} } } });
    expect(s).toContain('السعر (د.إ) من 100 إلى 120');
  });
  it('stock, rate, role', () => {
    expect(formatAuditSentence({ ...u, action: 'product_stock_updated', entity_id: 9, details: { from: 3, to: 0 } })).toContain('من 3 إلى 0');
    expect(formatAuditSentence({ ...u, action: 'rate_updated', details: { old_rate_sdg: 600, new_rate_sdg: 650 } })).toContain('من 600 إلى 650 ج.س');
    expect(formatAuditSentence({ ...u, action: 'change_user_role', entity_id: 2, details: { new_role: 'staff' } })).toContain('«موظف»');
  });
  it('details may arrive as a JSON string; bad JSON is ignored', () => {
    expect(parseDetails({ details: '{"a":1}' })).toEqual({ a: 1 });
    expect(parseDetails({ details: '{oops' })).toEqual({});
  });
  it('unknown action gets a neutral Arabic phrase, never raw english', () => {
    const s = formatAuditSentence({ ...u, action: 'something_new', entity_id: 1 });
    expect(s).toBe('سارة: إجراء إداري #1');
  });
  it('actor falls back to النظام, not a fake admin name', () => {
    expect(actorName({})).toBe('النظام');
    expect(actorName({ user: { name: '', email: 'ali@x.com' } })).toBe('ali');
  });
  it('filters only offer actions the API writes', () => {
    expect(ACTION_OPTIONS.map((o) => o.value)).toContain('product_stock_updated');
    expect(ACTION_OPTIONS.map((o) => o.value)).not.toContain('approve_proof');
    expect(actionLabel('order_lock_extended')).toBe('تمديد تثبيت السعر');
    expect(auditTone('coupon_delete')).toBe('danger');
  });
});
