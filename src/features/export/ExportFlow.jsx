import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import Sheet from '../../components/common/Sheet';
import { useToast } from '../../context/ToastContext';
import { buildCsv, downloadCsv, EXPORT_ROW_LIMIT } from '../../utils/csv';
import { collectPages, requestsNeeded } from './exportLogic';
import { describeApiError } from '../../api/errorMapper';
import styles from './export.module.css';

const fmt = (n) => new Intl.NumberFormat('en-US').format(n);

/**
 * 'تصدير' flow. Exports the rows already on screen, or loads the remaining pages first (up to 2000
 * rows, one request at a time, cancellable). Nothing is requested until the user chooses to.
 *
 * props: columns, filename, loadedRows, total (server total or null), pageSize, fetchPage(page) -> { rows, hasMore },
 * keyOf(row) for de-duplication, onExported(rowCount) called after the file is saved (audit log), className
 */
export default function ExportFlow({ columns, filename, loadedRows, total = null, pageSize = 50, fetchPage, keyOf, pii = false, onExported, className = '' }) {
  const { success, error: toastError } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errMsg, setErrMsg] = useState('');
  const ctl = useRef(null);

  const target = total ? Math.min(total, EXPORT_ROW_LIMIT) : EXPORT_ROW_LIMIT;
  const canLoadMore = Boolean(fetchPage) && loadedRows.length < target && (total === null || loadedRows.length < total);
  // The full export always starts at page 1 with an empty list (on-screen pages use another size), so rows never repeat.
  const reqs = requestsNeeded(0, target, pageSize);

  const finish = (rows, truncated) => {
    downloadCsv(`${filename}-${new Date().toISOString().slice(0, 10)}.csv`, buildCsv(columns, rows));
    try { onExported?.(rows.length); } catch { /* the audit call must never break the export */ }
    success(truncated ? `تم تصدير ${fmt(rows.length)} صفاً. هذا الحد الأقصى للتصدير.` : `تم تصدير ${fmt(rows.length)} صفاً.`);
    setOpen(false);
  };

  const exportLoaded = () => finish(loadedRows.slice(0, EXPORT_ROW_LIMIT), loadedRows.length > EXPORT_ROW_LIMIT);

  const exportAll = async () => {
    setBusy(true);
    setErrMsg('');
    setProgress(0);
    ctl.current = new AbortController();
    try {
      const res = await collectPages({ fetchPage, startPage: 1, initialRows: [], keyOf, signal: ctl.current.signal, onProgress: setProgress });
      if (res.aborted) return;
      finish(res.rows, res.truncated);
    } catch (e) {
      const m = describeApiError(e, 'تعذر تحميل بقية الصفوف. يمكنك تصدير المحمّل فقط.').message;
      setErrMsg(m);
      toastError(m);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    ctl.current?.abort();
    setBusy(false);
    setOpen(false);
  };

  return (
    <>
      <button type="button" className={`${styles.btn} ${className}`} onClick={() => { setErrMsg(''); setOpen(true); }}>
        <Download size={16} aria-hidden="true" />
        <span>تصدير</span>
      </button>
      <Sheet isOpen={open} onClose={close} title="تصدير إلى ملف CSV">
        <div className={styles.body}>
          <p className={styles.note}>المحمّل الآن: {fmt(loadedRows.length)} صفاً{total ? ` من ${fmt(total)}` : ''}.</p>
          <p className={styles.muted}>الحد الأقصى للتصدير {fmt(EXPORT_ROW_LIMIT)} صف. الملف يُنشأ على جهازك ولا يُرفع إلى أي مكان. يفتح في إكسل بالعربية.</p>
          {pii ? <p className={styles.muted}>يحتوي الملف على أسماء وهواتف العملاء. احفظه في مكان آمن واحذفه بعد الاستخدام.</p> : null}
          {canLoadMore ? (
            <p className={styles.muted}>تحميل الباقي يرسل نحو {fmt(reqs)} طلباً متتابعاً إلى الخادم. استخدمه عند الحاجة فقط.</p>
          ) : null}
          {busy ? (
            <>
              <progress className={styles.progress} max={target} value={progress} aria-label="تقدم التحميل" />
              <p className={styles.muted} role="status" aria-live="polite">تم تحميل {fmt(progress)} من {fmt(target)} صف...</p>
            </>
          ) : null}
          {errMsg ? <p className={styles.err} role="alert">{errMsg}</p> : null}
          <div className={styles.row}>
            <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={exportLoaded} disabled={busy || loadedRows.length === 0}>
              تصدير المحمّل ({fmt(loadedRows.length)})
            </button>
            {canLoadMore ? (
              <button type="button" className={styles.btn} onClick={exportAll} disabled={busy}>
                تحميل الباقي ثم التصدير
              </button>
            ) : null}
            <button type="button" className={styles.btn} onClick={close}>{busy ? 'إيقاف' : 'إغلاق'}</button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
