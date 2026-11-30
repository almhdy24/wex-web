// Numeric text input normalisation shared by the product form. Never silently changes the magnitude:
// "12.5" stays "12.5" (and then fails integer validation) instead of becoming "125".

/** Arabic-Indic and Persian digits -> ASCII; Arabic decimal/thousands separators -> '.' / ','. */
export function toAsciiNumber(raw) {
  return String(raw ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.')
    .replace(/[٬،]/g, ',');
}

/** Cleans what the user typed: ASCII digits, thousands commas removed, at most one decimal point. */
export function normalizeNumberInput(raw, { decimal = true } = {}) {
  let s = toAsciiNumber(raw).replace(/[,\s]/g, '').replace(decimal ? /[^\d.]/g : /[^\d]/g, '');
  const i = s.indexOf('.');
  if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
  return s;
}

/** Parses a normalised value; ok=false when it is empty, not finite or not a whole number (when wholeOnly). */
export function parseNumber(raw, { wholeOnly = false } = {}) {
  const s = normalizeNumberInput(raw);
  if (s === '' || s === '.') return { ok: false, value: null, empty: true };
  const n = Number(s);
  if (!Number.isFinite(n)) return { ok: false, value: null, empty: false };
  return { ok: !wholeOnly || Number.isInteger(n), value: n, empty: false };
}
