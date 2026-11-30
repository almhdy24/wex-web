/**
 * GET /account/export -> a JSON file generated in the browser (a Blob URL), never a server download link.
 */

/** @param {Date} [now] */
export function exportFileName(now = new Date()) {
  const d = now.toISOString().slice(0, 10);
  return `wex-account-data-${d}.json`;
}

/**
 * @param {unknown} payload the `data` of the export response (or the whole body)
 * @param {Date} [now]
 * @returns {{blob: Blob, filename: string, bytes: number}}
 */
export function buildExportBlob(payload, now = new Date()) {
  const text = JSON.stringify(payload ?? {}, null, 2);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  return { blob, filename: exportFileName(now), bytes: blob.size };
}

/**
 * Starts the download through a temporary anchor and releases the Blob URL afterwards.
 * @returns {boolean} whether a download was triggered
 */
export function downloadExport({ blob, filename }, doc = typeof document !== 'undefined' ? document : null, urlTools = typeof URL !== 'undefined' ? URL : null) {
  if (!doc || !urlTools || typeof urlTools.createObjectURL !== 'function') return false;
  const href = urlTools.createObjectURL(blob);
  try {
    const a = doc.createElement('a');
    a.href = href;
    a.download = filename;
    a.rel = 'noopener';
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    return true;
  } finally {
    setTimeout(() => urlTools.revokeObjectURL(href), 4000);
  }
}
