/**
 * Groups the product page spec rows by the schema groups.
 * GET /products/{slug} gives `specs` as {label: text}; GET /spec-schema gives fields with
 * {key, label, type, group}. Rows are matched by label. A few labels are composed by the API from several
 * fields (processor, RAM, storage, graphics, screen): they take the group of the first field.
 */

export const GROUP_ORDER = ['basic', 'cpu', 'memory', 'gpu', 'screen', 'extra'];

export const GROUP_LABELS = {
  basic: 'الأساسيات',
  cpu: 'المعالج',
  memory: 'الذاكرة والتخزين',
  gpu: 'الرسوميات',
  screen: 'الشاشة',
  extra: 'تفاصيل أخرى',
};

const COMPOSITE_GROUP = {
  'المعالج': 'cpu',
  'الرام': 'memory',
  'التخزين': 'memory',
  'بطاقة الرسوميات': 'gpu',
  'الشاشة': 'screen',
};

const MULTI_SEPARATOR = /\s*،\s*/;

/**
 * @typedef {{key: string, label: string, type: string, group?: string|null, show_on_card?: boolean}} SchemaField
 * @typedef {{label: string, value: string, chips: string[]|null}} SpecRow
 * @typedef {{group: string, title: string, rows: SpecRow[]}} SpecGroup
 */

/**
 * @param {Record<string, unknown>|null|undefined} specs
 * @param {SchemaField[]} fields
 * @returns {SpecGroup[]}
 */
export function groupSpecs(specs, fields = []) {
  if (!specs || typeof specs !== 'object' || Array.isArray(specs)) return [];
  const byLabel = new Map(fields.map((f) => [f.label, f]));
  const buckets = new Map();
  for (const [label, raw] of Object.entries(specs)) {
    const value = raw === null || raw === undefined ? '' : String(raw).trim();
    if (!value) continue;
    const field = byLabel.get(label);
    const group = field?.group || COMPOSITE_GROUP[label] || 'extra';
    const chips = field?.type === 'multiselect'
      ? value.split(MULTI_SEPARATOR).map((x) => x.trim()).filter(Boolean)
      : null;
    if (!buckets.has(group)) buckets.set(group, []);
    buckets.get(group).push({ label, value, chips: chips && chips.length > 1 ? chips : null });
  }
  const known = GROUP_ORDER.filter((g) => buckets.has(g));
  const unknown = [...buckets.keys()].filter((g) => !GROUP_ORDER.includes(g));
  return [...known, ...unknown].map((group) => ({
    group,
    title: GROUP_LABELS[group] || GROUP_LABELS.extra,
    rows: buckets.get(group),
  }));
}

/** The first `max` rows in schema order, for the key-specs grid. */
export function keySpecs(groups, max = 6) {
  const flat = groups.flatMap((g) => g.rows);
  return flat.slice(0, max);
}
