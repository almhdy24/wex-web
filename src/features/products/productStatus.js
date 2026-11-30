/**
 * Product status tabs (API 1.11): published / draft / archived counts come from meta.status_counts of the
 * list response (whole catalogue, independent of the current filters). Hidden products are the archived
 * ones (status=archived is the same set as hidden), so one 'مؤرشفة' tab covers both.
 * Restore: PATCH /admin/products/{id} {status:'published'}.
 */
export const PRODUCT_STATUS_CHIPS = [
  { value: '', label: 'الكل' },
  { value: 'published', label: 'منشور', count: 'published' },
  { value: 'draft', label: 'مسودة', count: 'draft' },
  { value: 'archived', label: 'مؤرشفة', count: 'archived' },
  { value: 'out', label: 'نفد', count: 'out_of_stock' },
  { value: 'review', label: 'تحتاج مراجعة', count: 'needs_review' },
];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
};

/** Reads meta.status_counts; returns null when the API did not send it (older server). */
export function readStatusCounts(meta) {
  const s = meta?.status_counts;
  if (!s || typeof s !== 'object') return null;
  return { published: num(s.published) ?? 0, draft: num(s.draft) ?? 0, archived: num(s.archived) ?? 0 };
}

/**
 * Count shown on each chip: status_counts for published/draft/archived, the /products/counts payload for
 * out_of_stock and needs_review. Returns null when no count is known (the badge is hidden, never 0).
 */
export function chipCount(chip, statusCounts, counts) {
  if (!chip.count) return null;
  if (statusCounts && chip.count in statusCounts) return statusCounts[chip.count];
  const v = num(counts?.[chip.count]);
  return v;
}

export const RESTORE_PAYLOAD = Object.freeze({ status: 'published' });
/** Undo of a restore hides the product again with the same field the quick toggle uses. */
export const REARCHIVE_PAYLOAD = Object.freeze({ is_active: 0 });

export function isArchivedProduct(p) {
  const draft = Number(p?.is_draft) === 1 || p?.is_draft === true;
  const active = Number(p?.is_active) === 1 || p?.is_active === true;
  return !draft && !active;
}
