/** Client-side CSV: Excel-friendly (BOM, CRLF) and safe against spreadsheet formula injection. */

export const EXPORT_ROW_LIMIT = 2000;

/** Cells that start with one of these are executed as formulas by Excel/Sheets. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One CSV cell. Numbers stay numbers (a real -5 is not a formula); strings that could be a formula
 * get a leading apostrophe; fields with comma, quote, CR/LF or edge spaces are quoted.
 */
export function csvCell(value, { text = false } = {}) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
  let s = String(value);
  // Phone-like columns keep the leading 0 or + in Excel (text formula), never user-controlled formulas.
  if (text && /^[\d+][\d\s-]*$/.test(s.trim())) return '"=""' + s.trim() + '"""';
  // Leading blanks must not hide a formula start.
  if (FORMULA_START.test(s.replace(/^[ \u00a0]+/, ''))) s = `'${s}`;
  if (/[",\r\n]/.test(s) || s !== s.trim()) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** columns: [{ header, value: (row) => any }]. Returns text starting with a UTF-8 BOM. */
export function buildCsv(columns, rows) {
  const head = columns.map((c) => csvCell(c.header)).join(',');
  const body = (rows || []).map((r) => columns.map((c) => csvCell(c.value(r), { text: Boolean(c.text) })).join(','));
  return `\uFEFF${[head, ...body].join('\r\n')}\r\n`;
}

export function capRows(rows, max = EXPORT_ROW_LIMIT) {
  const list = rows || [];
  return { rows: list.slice(0, max), truncated: list.length > max, total: list.length };
}

/** Triggers the browser download. Not covered by unit tests (needs a DOM + Blob URL). */
export function downloadCsv(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
