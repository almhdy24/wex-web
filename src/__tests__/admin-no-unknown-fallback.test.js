import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getStockStatusInfo, getOrderStatusInfo, formatSdg } from '../utils/formatters';

const ROOTS = ['src/pages/admin', 'src/components/admin', 'src/content', 'src/features'];
const FILES = ['src/utils/formatters.js'];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p);
  return /\.(jsx?|mjs)$/.test(e.name) ? [p] : [];
});
const BANNED = ['غير محدد', 'غير معروف'];

describe('admin screens never show a generic unknown label', () => {
  it('no admin source contains غير محدد / غير معروف (comments included, so a revert is caught)', () => {
    const hits = [];
    for (const f of [...ROOTS.flatMap(walk), ...FILES]) {
      const text = fs.readFileSync(f, 'utf8');
      for (const b of BANNED) if (text.includes(b)) hits.push(`${f}: ${b}`);
    }
    expect(hits).toEqual([]);
  });
  it('unknown stock / order status show the raw value, not a generic label', () => {
    expect(getStockStatusInfo('weird').label).toBe('weird');
    expect(getOrderStatusInfo('weird').label).toBe('weird');
    expect(getStockStatusInfo('').label).toBe('—');
  });
  it('money: the currency comes after the number', () => {
    expect(formatSdg(1250000)).toBe('1,250,000 ج.س');
  });
});
