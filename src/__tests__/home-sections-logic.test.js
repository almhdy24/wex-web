import { describe, it, expect } from 'vitest';
import { SOURCES, TYPE_CHOICES, generateSectionKey, normalizeSection, sectionPayload } from '../features/homeSections/homeSectionsLogic';

describe('home sections admin logic', () => {
  it('offers only the four sources the web renders', () => {
    expect(SOURCES.map((s) => s.value)).toEqual(['newest', 'type', 'category', 'featured']);
    expect(SOURCES.some((s) => s.value === 'accessories')).toBe(false);
  });
  it('maps a legacy accessories section to the type source with accessory', () => {
    expect(normalizeSection({ source: 'accessories', source_value: '' })).toMatchObject({ source: 'type', source_value: 'accessory' });
    expect(normalizeSection({ source: 'category', source_value: 'x' })).toMatchObject({ source: 'category', source_value: 'x' });
    expect(TYPE_CHOICES.map((t) => t.value)).toContain('accessory');
  });
  it('generates a unique non-empty key the API accepts, and keeps the existing key on edit', () => {
    const a = generateSectionKey('أحدث الأجهزة');
    const b = generateSectionKey('أحدث الأجهزة');
    expect(a).toMatch(/^[a-z0-9_-]{3,}$/);
    expect(a).not.toBe(b);
    expect(sectionPayload({ title: ' س ', source: 'newest', source_value: 'zzz', limit: 8, is_active: true }, null).key).toMatch(/^[a-z0-9_-]+$/);
    expect(sectionPayload({ title: 'س', source: 'newest', limit: 8, is_active: true }, { key: 'old-key' }).key).toBe('old-key');
  });
  it('drops source_value for sources that do not use it and trims the title', () => {
    const p = sectionPayload({ title: '  عنوان ', source: 'featured', source_value: 'zzz', limit: 8, is_active: true }, null);
    expect(p.source_value).toBe('');
    expect(p.title).toBe('عنوان');
  });
});
