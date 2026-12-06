import { describe, expect, it } from 'vitest';
import table from '../../docs/copy/plural_table.json';
import { plural } from '../utils/plural';
import { t } from '../utils/strings';
import { STRINGS } from '../strings.g.js';

describe('plural (shared table with tools/plural_ar.py)', () => {
  for (const [noun, rows] of Object.entries(table)) {
    it(`${noun}: every row of the table`, () => {
      for (const [n, expected] of Object.entries(rows)) {
        expect(plural(noun, Number(n)), `${noun} ${n}`).toBe(expected);
      }
    });
  }

  it('covers the seven nouns and 0..25 plus 100', () => {
    expect(Object.keys(table)).toEqual(['جهاز', 'قطعة', 'عنصر', 'طلب', 'ساعة', 'يوم', 'دقيقة']);
    expect(Object.keys(table['جهاز'])).toHaveLength(27);
  });

  it('owner examples', () => {
    expect(plural('جهاز', 1)).toBe('جهاز واحد');
    expect(plural('جهاز', 2)).toBe('جهازان');
    expect(plural('جهاز', 3)).toBe('3 أجهزة');
    expect(plural('جهاز', 12)).toBe('12 جهازًا');
    expect(plural('جهاز', 0)).toBe('لا أجهزة');
  });

  it('unknown noun throws', () => {
    expect(() => plural('كلب', 3)).toThrow();
  });
});

describe('t() strings', () => {
  it('returns seeded copy and fills placeholders', () => {
    expect(t('cart.added')).toBe('أُضيف إلى السلة');
    expect(t('notify.paid', { orderNo: 'WEX-1' })).toBe('تأكد دفع الطلب WEX-1.');
  });
  it('throws on unknown key or missing placeholder', () => {
    expect(() => t('nope')).toThrow();
    expect(() => t('notify.paid')).toThrow();
  });
  it('seeded with 143 keys', () => {
    expect(Object.keys(STRINGS)).toHaveLength(143); // +net.admin_server_down (round C.7)
  });
});
