/** Home sections (admin): the four sources the web HomePage renders, key generation, payload shaping. */

export const SOURCES = [
  { value: 'newest', label: 'الأحدث وصولاً', needsValue: false },
  { value: 'type', label: 'حسب نوع الجهاز', needsValue: true },
  { value: 'category', label: 'قسم محدد', needsValue: true },
  { value: 'featured', label: 'الأجهزة المختارة', needsValue: false },
];

export const TYPE_CHOICES = [
  { value: 'laptop', label: 'حواسيب' },
  { value: 'phone', label: 'هواتف' },
  { value: 'accessory', label: 'ملحقات' },
];

export function sourceLabel(value) {
  return SOURCES.find((s) => s.value === value)?.label || 'الأحدث وصولاً';
}

/** A section saved with the old `accessories` source is shown (and re-saved) as type = accessory. */
export function normalizeSection(sec) {
  if (sec?.source === 'accessories') return { ...sec, source: 'type', source_value: sec.source_value || 'accessory' };
  if (!SOURCES.some((s) => s.value === sec?.source)) return { ...sec, source: 'newest', source_value: '' };
  return { ...sec };
}

/** The API still requires `key` (unique); the admin never types it. */
export function generateSectionKey() {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `sec-${Date.now().toString(36)}-${rnd}`;
}

export function sectionPayload(form, editing) {
  const source = SOURCES.some((s) => s.value === form.source) ? form.source : 'newest';
  const needs = SOURCES.find((s) => s.value === source).needsValue;
  return {
    key: editing?.key || generateSectionKey(),
    title: String(form.title || '').trim(),
    source,
    source_value: needs ? String(form.source_value || '').trim() : '',
    limit: Math.min(24, Math.max(1, Number(form.limit) || 8)),
    is_active: Boolean(form.is_active),
  };
}
