import { describe, it, expect } from 'vitest';
import {
  LIMITS, EMPTY_PROMO, newPromoForm, nowLocalInput, endFromQuick, quickEndOf, validatePromo, mapApiErrors,
  imageWarnings, previewPromoFrom, reorderChanges, dateRangeText, whatsappMessageWith, validateActionValue,
} from '../pages/admin/promotions/promoLogic';

describe('promo editor limits come from the API', () => {
  it('title 40, subtitle 90', () => {
    expect(LIMITS.title).toBe(40);
    expect(LIMITS.subtitle).toBe(90);
    expect(validatePromo({ ...EMPTY_PROMO, title: 'ا'.repeat(41) }).title).toMatch(/40/);
    expect(validatePromo({ ...EMPTY_PROMO, title: 'ا'.repeat(40), subtitle: 'ا'.repeat(91) }).subtitle).toMatch(/90/);
  });
});

describe('start defaults to now (Khartoum), end has quick options', () => {
  const now = new Date('2026-12-02T10:30:45.000Z'); // 12:30 in Khartoum
  it('nowLocalInput is Khartoum local time rounded down to the minute', () => {
    expect(nowLocalInput(now)).toBe('2026-12-02T12:30');
    expect(newPromoForm(now).starts_at).toBe('2026-12-02T12:30');
    expect(newPromoForm(now).ends_at).toBe('');
  });
  it('quick end options add days to the start; none clears', () => {
    expect(endFromQuick('2026-12-02T12:30', 7)).toBe('2026-12-09T12:30');
    expect(endFromQuick('2026-12-02T12:30', 30)).toBe('2027-01-01T12:30');
    expect(endFromQuick('2026-12-02T12:30', 'none')).toBe('');
    expect(quickEndOf('2026-12-02T12:30', '2026-12-09T12:30')).toBe('7');
    expect(quickEndOf('2026-12-02T12:30', '')).toBe('none');
    expect(quickEndOf('2026-12-02T12:30', '2026-12-05T00:00')).toBe('custom');
  });
  it('end must be after start with an Arabic message', () => {
    expect(validatePromo({ ...EMPTY_PROMO, title: 'ع', starts_at: '2026-12-02T12:30', ends_at: '2026-12-02T12:30' }).ends_at).toBe('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية');
  });
});

describe('API 422 field errors are shown inline', () => {
  it('maps Arabic messages per field, arrays take the first, non-Arabic becomes a generic line', () => {
    expect(mapApiErrors({ errors: { title: 'العنوان طويل', cta_label: ['اكتب نص الزر'], x: 'bad' } })).toEqual({
      title: 'العنوان طويل', cta_label: 'اكتب نص الزر', x: 'قيمة غير صحيحة',
    });
    expect(mapApiErrors({})).toEqual({});
  });
});

describe('action values', () => {
  it('url must be https; whatsapp needs text; product and category need a pick', () => {
    expect(validateActionValue('url', 'http://a.com')).toMatch(/https/);
    expect(validateActionValue('url', 'https://a.com/x')).toBe('');
    expect(validateActionValue('url', 'https://a b')).toMatch(/https/);
    expect(validateActionValue('product', '')).toMatch(/منتج/);
    expect(validateActionValue('category', '')).toMatch(/قسم/);
    expect(validateActionValue('whatsapp', ' ')).toMatch(/رسالة/);
    expect(validateActionValue('whatsapp', 'x'.repeat(301))).toMatch(/300/);
    expect(validateActionValue('none', '')).toBe('');
  });
  it('whatsapp message gets the product name inserted', () => {
    expect(whatsappMessageWith('', 'HP 440')).toBe('مرحباً، أريد الاستفسار عن HP 440');
    expect(whatsappMessageWith('أسأل عن', 'HP 440')).toBe('أسأل عن HP 440');
  });
});

describe('image rules for image templates', () => {
  it('warns about ratio and size, nothing for a good 2:1 image', () => {
    expect(imageWarnings({ width: 1200, height: 600, bytes: 200000 })).toEqual([]);
    expect(imageWarnings({ width: 1000, height: 1000, bytes: 1000 }).join(' ')).toMatch(/2:1/);
    expect(imageWarnings({ width: 1200, height: 600, bytes: 900000 }).join(' ')).toMatch(/600/);
    expect(imageWarnings({ width: 400, height: 200, bytes: 1000 }).join(' ')).toMatch(/1200/);
    expect(imageWarnings({ url: 'x' })).toEqual([]);
    expect(imageWarnings(null)).toEqual([]);
  });
});

describe('preview never shows a blank block', () => {
  it('fills placeholders when the form is empty and keeps typed text', () => {
    const empty = previewPromoFrom(EMPTY_PROMO, null);
    expect(empty.title).toBeTruthy();
    expect(empty.subtitle).toBeTruthy();
    expect(empty.layout).toBe('text');
    expect(previewPromoFrom({ ...EMPTY_PROMO, title: 'عرض الشتاء' }, null).title).toBe('عرض الشتاء');
  });
  it('an image layout without an image previews as text', () => {
    expect(previewPromoFrom({ ...EMPTY_PROMO, layout: 'image' }, null).layout).toBe('text');
    expect(previewPromoFrom({ ...EMPTY_PROMO, layout: 'image' }, { url: 'https://x/y.jpg' }).layout).toBe('image');
  });
});

describe('list: date range, reorder by priority', () => {
  it('shows start and end or the open-ended words', () => {
    expect(dateRangeText({ starts_at: null, ends_at: null })).toBe('من الآن، بدون نهاية');
    expect(dateRangeText({ starts_at: '2026-11-26T23:48:00.000Z', ends_at: null })).toContain('بدون نهاية');
    expect(dateRangeText({ starts_at: '2026-11-26T23:48:00.000Z', ends_at: '2026-11-30T10:00:00.000Z' })).toContain('إلى');
  });
  const list = [
    { id: 1, placement: 'home_hero', priority: 0 },
    { id: 2, placement: 'home_hero', priority: 0 },
    { id: 3, placement: 'home_strip', priority: 5 },
    { id: 4, placement: 'home_hero', priority: 0 },
  ];
  it('moving up within a placement gives the group distinct descending priorities', () => {
    const ch = reorderChanges(list, 2, 'up');
    expect(ch).toEqual([{ id: 2, priority: 3 }, { id: 1, priority: 2 }, { id: 4, priority: 1 }]);
  });
  it('moving the first up or the last down changes nothing', () => {
    expect(reorderChanges(list, 1, 'up')).toEqual([]);
    expect(reorderChanges(list, 4, 'down')).toEqual([]);
    expect(reorderChanges(list, 3, 'up')).toEqual([]);
  });
  it('only ids whose priority changes are returned', () => {
    const l = [{ id: 1, placement: 'p', priority: 3 }, { id: 2, placement: 'p', priority: 2 }, { id: 3, placement: 'p', priority: 1 }];
    expect(reorderChanges(l, 3, 'up')).toEqual([{ id: 3, priority: 2 }, { id: 2, priority: 1 }]);
  });
});
