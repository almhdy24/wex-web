// The one line under the product title: processor, RAM and storage (with type), built from specs only.
// "Core i5 · 16 GB DDR4 · 256 GB SSD". Never the model or the name.
const pick = (map, labels, legacyKeys) => {
  for (const l of labels) if (map[l]) return String(map[l]);
  for (const k of legacyKeys) if (map[k]) return String(map[k]);
  return '';
};

export function specSummary(product) {
  const map = product?.specs && typeof product.specs === 'object' && !Array.isArray(product.specs) ? product.specs : {};
  // processor composite is "Core i5 · الجيل 8 · 8350U": only the family reads well in one line
  const cpu = pick(map, ['المعالج'], ['cpu', 'processor']).split(' · ')[0].trim();
  const ram = pick(map, ['الرام', 'الذاكرة'], ['ram']).trim();
  const storage = pick(map, ['التخزين', 'سعة التخزين'], ['storage', 'ssd', 'hdd']).trim();
  return [cpu, ram, storage].filter(Boolean).join(' · ');
}
