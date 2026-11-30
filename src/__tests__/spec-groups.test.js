import { describe, it, expect } from 'vitest';
import { groupSpecs, keySpecs } from '../utils/specGroups';
import { imageSources } from '../utils/imageVariants';

const fields = [
  { key: 'model', label: 'الموديل', type: 'text', group: 'basic' },
  { key: 'ports', label: 'المنافذ', type: 'multiselect', group: 'extra' },
  { key: 'ram_gb', label: 'حجم الرام', type: 'select', group: 'memory' },
];

describe('groupSpecs', () => {
  it('groups by schema group in canonical order and drops empty values', () => {
    const g = groupSpecs({ 'حجم الرام': '8 GB', 'الموديل': 'X1', 'فارغ': '  ', 'المنافذ': 'USB-C، HDMI، VGA' }, fields);
    expect(g.map((x) => x.group)).toEqual(['basic', 'memory', 'extra']);
    expect(g[0].title).toBe('الأساسيات');
    expect(g[2].rows[0].chips).toEqual(['USB-C', 'HDMI', 'VGA']);
  });

  it('puts composed labels in their group and unknown labels in extra', () => {
    const g = groupSpecs({ 'المعالج': 'i5 · 8', 'شيء': 'قيمة' }, fields);
    expect(g.map((x) => x.group)).toEqual(['cpu', 'extra']);
  });

  it('works without a schema and tolerates bad input', () => {
    expect(groupSpecs({ a: '1' })[0].group).toBe('extra');
    expect(groupSpecs(null)).toEqual([]);
    expect(groupSpecs([1, 2])).toEqual([]);
  });

  it('a single multiselect value is not shown as chips', () => {
    expect(groupSpecs({ 'المنافذ': 'USB-C' }, fields)[0].rows[0].chips).toBeNull();
  });

  it('keySpecs keeps schema order and caps', () => {
    const g = groupSpecs({ 'حجم الرام': '8', 'الموديل': 'X' }, fields);
    expect(keySpecs(g, 1).map((r) => r.label)).toEqual(['الموديل']);
  });
});

describe('imageSources', () => {
  it('builds a srcset from variants and falls back to path', () => {
    const s = imageSources({ path: '/u/a.jpg', variants: { w480: '/u/a-480.webp', w960: '/u/a-960.webp', w1600: '/u/a-1600.webp', card_webp: '/u/a-card.webp' } });
    expect(s.srcSet).toMatch(/480w.*960w.*1600w/);
    expect(s.card).toMatch(/a-card\.webp$/);
    expect(s.full).toMatch(/a-1600\.webp$/);
    const old = imageSources({ path: '/u/b.jpg' });
    expect(old.srcSet).toBeUndefined();
    expect(old.src).toMatch(/b\.jpg$/);
    expect(imageSources(null).src).toBeNull();
  });
});
