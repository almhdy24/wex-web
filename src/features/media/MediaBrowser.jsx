import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Info, RotateCcw, Upload, X } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { rovingNext } from '../../components/admin/roving';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import MediaDetail from './MediaDetail';
import useMediaLibrary from './useMediaLibrary';
import useMediaUpload from './useMediaUpload';
import { altStatus, formatBytes, queueSummary, thumbUrl, toggleSelection, unusedAssets } from './mediaLogic';
import styles from './media.module.css';

const STATUS_TEXT = { queued: 'في الانتظار', uploading: 'جارٍ الرفع', done: 'تم الرفع', duplicate: 'موجودة مسبقاً في المكتبة', error: '' };

/**
 * Library browser used by the picker (mode 'pick') and by the library page (mode 'manage').
 * Pick mode: tapping a tile selects it (single or multi); the info button opens details.
 * Manage mode: tapping a tile opens details.
 */
export default function MediaBrowser({
  mode = 'manage', selection = 'single', max = 1, usage = 'product', selectedIds = [], onSelectedChange, onKnownChange, onMeta, active = true, backRef,
}) {
  const { success, warning, actionToast } = useToast();
  const lib = useMediaLibrary({ enabled: active });
  const picking = mode === 'pick';
  const [detail, setDetail] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const fileInput = useRef(null);
  const searchRef = useRef(null);
  const gridRef = useRef(null);
  const lastTile = useRef(null);
  const dragDepth = useRef(0);

  const select = useCallback((asset) => {
    if (!picking) return;
    const next = toggleSelection(selectedIds, asset.id, { mode: selection, max });
    if (next === selectedIds && selection === 'multi' && !selectedIds.includes(asset.id)) warning(`الحد الأقصى ${max} صور`);
    onSelectedChange?.(next, asset);
  }, [picking, selectedIds, selection, max, onSelectedChange, warning]);

  const upload = useMediaUpload({
    onUploaded: (asset) => {
      lib.addUploaded(asset);
      if (picking) {
        if (selection === 'single') onSelectedChange?.([asset.id], asset);
        else if (!selectedIds.includes(asset.id) && selectedIds.length < max) onSelectedChange?.([...selectedIds, asset.id], asset);
      }
    },
    onCapped: (n) => warning(`أُضيف 50 ملفاً فقط في الدفعة الواحدة. لم تُضف ${n} ملفات. أعد رفعها بعد انتهاء الدفعة.`),
    onIgnored: (n) => warning(n === 1 ? 'تم تجاهل ملف ليس صورة' : `تم تجاهل ${n} ملفات ليست صوراً`),
  });

  useEffect(() => { onKnownChange?.(lib.items); }, [lib.items, onKnownChange]);
  useEffect(() => { onMeta?.(lib.meta); }, [lib.meta, onMeta]);

  // Stable handle so the paste listener is not re-bound whenever the upload hook returns new callbacks.
  const addFilesRef = useRef(upload.addFiles);
  addFilesRef.current = upload.addFiles;

  // Paste images from the clipboard (screenshots, copied photos).
  useEffect(() => {
    if (!active) return undefined;
    const onPaste = (e) => {
      const files = Array.from(e.clipboardData?.files || []).filter((f) => /^image\//.test(f.type));
      if (files.length === 0) return;
      e.preventDefault();
      addFilesRef.current(files);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [active]);

  const onDragEnter = (e) => { if (e.dataTransfer?.types?.includes('Files')) { dragDepth.current += 1; setDragging(true); } };
  const onDragLeave = () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragging(false); };
  const onDrop = (e) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (e.dataTransfer?.files?.length) upload.addFiles(e.dataTransfer.files);
  };

  const openDetail = (asset, el) => { lastTile.current = el || null; setDetail(asset); };
  const closeDetail = () => {
    setDetail(null);
    requestAnimationFrame(() => { (lastTile.current && document.contains(lastTile.current) ? lastTile.current : searchRef.current)?.focus?.(); });
  };

  useEffect(() => {
    if (!backRef) return undefined;
    backRef.current = () => { if (detail) { closeDetail(); return true; } return false; };
    return () => { backRef.current = null; };
  });

  const onGridKey = (e) => {
    const tiles = Array.from(gridRef.current?.querySelectorAll('[data-tile]') || []);
    const i = tiles.indexOf(document.activeElement);
    if (i < 0) return;
    const rtl = getComputedStyle(gridRef.current).direction === 'rtl';
    const n = rovingNext(e.key, i, tiles.length, rtl);
    if (n === null) return;
    e.preventDefault();
    tiles[n]?.focus();
  };

  const unused = unusedAssets(lib.items);
  const bulkDelete = async () => {
    setBulkBusy(true);
    const done = [];
    let failed = 0;
    for (const a of unused) {
      try { await adminApi.deleteMedia(a.id); done.push(a.id); lib.removeItem(a.id); } catch { failed += 1; }
    }
    setBulkBusy(false);
    setBulkOpen(false);
    if (done.length) {
      actionToast(`نُقلت ${done.length} صورة إلى المحذوفات${failed ? `، وتعذر حذف ${failed}` : ''}`, {
        label: 'تراجع',
        onClick: async () => {
          let bad = 0;
          for (const id of done) { try { await adminApi.restoreMedia(id); } catch { bad += 1; } }
          lib.reload();
          if (bad) warning(`تعذرت استعادة ${bad} صورة`); else success('تمت استعادة الصور');
        },
      });
    } else if (failed) {
      warning('تعذر حذف الصور غير المستخدمة. أعد المحاولة.');
    }
  };

  const onDeleted = (asset, opts) => {
    if (opts?.restored) { lib.reload(); return; }
    lib.removeItem(asset.id);
    if (selectedIds.includes(asset.id)) onSelectedChange?.(selectedIds.filter((x) => x !== asset.id), asset);
    setDetail(null);
    requestAnimationFrame(() => searchRef.current?.focus?.());
  };

  const sum = queueSummary(upload.queue);
  const libMeta = lib.meta?.library;
  const searching = Boolean(lib.q.trim()) || lib.usage === 'unused';

  return (
    <div className={`${styles.root} ${dragging ? styles.dropActive : ''}`} onDragEnter={onDragEnter} onDragLeave={onDragLeave} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <div hidden={Boolean(detail)} className={styles.root}>
        <div className={styles.toolbar}>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="media-search">بحث في المكتبة</label>
            <input id="media-search" ref={searchRef} type="search" className={styles.input} value={lib.q} onChange={(e) => lib.setQ(e.target.value)} placeholder="اسم الملف أو وصف الصورة" enterKeyHint="search" />
          </div>
          <div className={styles.field} style={{ flexBasis: 120 }}>
            <label className={styles.fieldLabel} htmlFor="media-sort">الترتيب</label>
            <select id="media-sort" className={styles.select} value={lib.sort} onChange={(e) => lib.setSort(e.target.value)}>
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
              <option value="largest">الأكبر حجماً</option>
            </select>
          </div>
        </div>
        <div className={styles.row}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => fileInput.current?.click()}>
            <Upload size={18} aria-hidden="true" />
            <span>رفع صور</span>
          </button>
          <button type="button" className={`${styles.chip} ${lib.usage === 'unused' ? styles.chipOn : ''}`} aria-pressed={lib.usage === 'unused'} onClick={() => lib.setUsage(lib.usage === 'unused' ? 'all' : 'unused')}>
            غير مستخدمة
          </button>
          {!picking && lib.usage === 'unused' && unused.length > 0 ? (
            <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setBulkOpen(true)}>حذف غير المستخدمة ({unused.length})</button>
          ) : null}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files?.length) upload.addFiles(e.target.files); e.target.value = ''; }} />
        <p className={styles.hint}>اختر من المعرض أو الكاميرا، أو اسحب الصور إلى هنا، أو الصقها من الحافظة.{libMeta ? ` في المكتبة ${libMeta.count} صورة (${formatBytes(libMeta.bytes)}).` : ''}</p>

        {upload.queue.length > 0 ? (
          <div>
            <ul className={styles.queue} aria-label="حالة رفع الصور" aria-live="polite">
              {upload.queue.map((it) => (
                <li key={it.key} className={styles.qItem}>
                  <span className={styles.qName}>{it.name}</span>
                  <span className={it.status === 'done' || it.status === 'duplicate' ? styles.qOk : undefined}>{STATUS_TEXT[it.status]}</span>
                  {it.status === 'error' ? (
                    <button type="button" className={styles.btn} onClick={() => upload.retry(it.key)} aria-label={`إعادة رفع ${it.name}`}><RotateCcw size={16} aria-hidden="true" /><span>إعادة</span></button>
                  ) : null}
                  {it.status !== 'uploading' ? (
                    <button type="button" className={styles.btn} onClick={() => upload.dismiss(it.key)} aria-label={`إزالة ${it.name} من القائمة`}><X size={16} aria-hidden="true" /></button>
                  ) : null}
                  {it.status === 'error' ? <p className={styles.qErr} role="alert">{it.error}</p> : null}
                </li>
              ))}
            </ul>
            {sum.active === 0 ? <button type="button" className={`${styles.btn} ${styles.more}`} onClick={upload.clearFinished}>مسح القائمة</button> : null}
          </div>
        ) : null}

        {lib.loading ? (
          <div className={styles.grid} aria-busy="true" aria-label="جارٍ تحميل الصور">{Array.from({ length: 8 }, (_, i) => <div key={i} className={styles.skel} />)}</div>
        ) : lib.error ? (
          <ErrorState title="تعذر تحميل المكتبة" message={lib.error.message} onRetry={lib.reload} />
        ) : lib.items.length === 0 ? (
          <EmptyState title={searching ? 'لا توجد صور مطابقة' : 'المكتبة فارغة'} description={searching ? 'غيّر كلمة البحث أو أزل التصفية.' : 'ارفع أول صورة بالضغط على رفع صور.'} />
        ) : (
          <>
            <ul className={styles.grid} ref={gridRef} onKeyDown={onGridKey} aria-label="صور المكتبة">
              {lib.items.map((a) => {
                const on = selectedIds.includes(a.id);
                const order = on && selection === 'multi' ? selectedIds.indexOf(a.id) + 1 : null;
                const label = `${a.alt_ar || a.original_name || `صورة ${a.id}`}${on ? '، محددة' : ''}`;
                return (
                  <li key={a.id} className={`${styles.tile} ${on ? styles.tileOn : ''}`}>
                    <button
                      type="button" data-tile className={styles.tileBtn} aria-label={label} aria-pressed={picking ? on : undefined}
                      onClick={(e) => (picking ? select(a) : openDetail(a, e.currentTarget))}
                    >
                      <img className={styles.thumb} src={thumbUrl(a)} alt="" loading="lazy" decoding="async" width="128" height="128" />
                      <span className={styles.badges}>
                        {a.in_use === false ? <span className={styles.badge}>غير مستخدمة</span> : null}
                        {altStatus(a) === 'missing' ? <span className={`${styles.badge} ${styles.badgeWarn}`}>بلا وصف</span> : null}
                      </span>
                    </button>
                    {on ? <span className={styles.mark} aria-hidden="true">{order || <Check size={14} />}</span> : null}
                    {picking ? (
                      <button type="button" className={styles.infoBtn} aria-label={`تفاصيل الصورة ${a.original_name || a.id}`} onClick={(e) => openDetail(a, e.currentTarget)}>
                        <span className={styles.infoDot}><Info size={16} aria-hidden="true" /></span>
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {lib.hasMore ? (
              <button type="button" className={`${styles.btn} ${styles.more}`} onClick={lib.loadMore} disabled={lib.loadingMore}>{lib.loadingMore ? 'جارٍ التحميل' : 'تحميل المزيد'}</button>
            ) : null}
          </>
        )}
      </div>

      {detail ? (
        <MediaDetail
          asset={detail} usage={usage} picking={picking} selected={selectedIds.includes(detail.id)}
          onToggleSelect={(a) => select(a)} onBack={closeDetail}
          onChanged={(a) => { lib.patchItem(a.id, a); setDetail(a); }} onDeleted={onDeleted}
        />
      ) : null}

      <ConfirmDialog
        isOpen={bulkOpen} onClose={() => !bulkBusy && setBulkOpen(false)} onConfirm={bulkDelete} loading={bulkBusy}
        title="حذف الصور غير المستخدمة" description={`ستُنقل ${unused.length} صورة غير مستخدمة إلى المحذوفات، ويمكن استعادتها خلال 30 يوماً.`}
        confirmLabel="حذف الصور" cancelLabel="إلغاء"
      />
    </div>
  );
}
