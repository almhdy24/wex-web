export const PRODUCT_STATUS_LABEL = { published: 'منشور', draft: 'مسودة', hidden: 'مخفي', out: 'نفد' };

export function productStatus(p) {
  if (Number(p?.is_draft) === 1 || p?.is_draft === true) return 'draft';
  if (!(Number(p?.is_active) === 1 || p?.is_active === true)) return 'hidden';
  if (Number(p?.stock_quantity) <= 0) return 'out';
  return 'published';
}

const COND = { new: 'جديد', used_imported: 'مستعمل مستورد', refurbished: 'مجدّد' };

/** Cost/private fields are never exported: only what the list screen already shows. */
export const PRODUCT_CSV_COLUMNS = [
  { header: 'الرمز', value: (p) => p.sku || '' },
  { header: 'الجهاز', value: (p) => p.name },
  { header: 'النوع', value: (p) => p.type || '' },
  { header: 'الماركة', value: (p) => p.brand_name || p.brand?.name || '' },
  { header: 'الحالة', value: (p) => COND[p.condition] || p.condition || '' },
  { header: 'السعر (د.إ)', value: (p) => Number(p.price_aed) || 0 },
  { header: 'السعر (ج.س)', value: (p) => (p.price_sdg ? Number(p.price_sdg) : '') },
  { header: 'المخزون', value: (p) => Number(p.stock_quantity) || 0 },
  { header: 'العرض', value: (p) => PRODUCT_STATUS_LABEL[productStatus(p)] },
];

/** Price input -> positive integer or null. Accepts Arabic digits. */
export function parsePriceInput(raw) {
  const ascii = String(raw ?? '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^\d]/g, '');
  const n = Number(ascii);
  return Number.isInteger(n) && n > 0 ? n : null;
}
