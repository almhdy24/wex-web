import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Images } from 'lucide-react';
import ImageGrid from '../../../components/admin/ImageGrid';
import FocalCropPreview from '../../../components/admin/FocalCropPreview';
import { compressImage } from '../../../utils/imageCompressor';
import MediaPicker from '../../../features/media/MediaPicker';
import { MAX_IMAGES, liveItems } from './imageState';
import styles from './ProductForm.module.css';

/**
 * Section 3: compact dropzone + sortable grid. Files are compressed locally and queued; they upload on save
 * (one request per file, so each tile shows its own state/error). Delete is soft with Undo until save.
 */
export default function PhotosSection({ images, actions, error, onWarn, onFilesAdded, confirm, published = false }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [selected, setSelected] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const room = MAX_IMAGES - liveItems(images).length;

  const add = async (fileList) => {
    const files = [...fileList].filter((f) => /^image\//.test(f.type));
    if (files.length < fileList.length) onWarn?.('لم تُقبل ملفات ليست صورًا');
    if (files.length > room) onWarn?.(`الحد الأقصى ${MAX_IMAGES} صور`);
    const take = files.slice(0, Math.max(room, 0));
    const prepared = await Promise.all(take.map(async (f) => {
      try { return await compressImage(f, 1600, 0.82); } catch { return f; }
    }));
    actions.addFiles(prepared);
    onFilesAdded?.();
  };
  const sel = images.find((i) => i.key === selected && !i.deleted) || null;
  const previewRef = useRef(null);
  useEffect(() => {
    if (!selected) return;
    previewRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    previewRef.current?.focus?.({ preventScroll: true });
  }, [selected]);

  return (
    <div className={styles.photos}>
      <button
        type="button"
        className={`${styles.drop} ${over ? styles.dropOver : ''} ${error ? styles.dropErr : ''}`}
        disabled={room <= 0}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
      >
        <ImagePlus size={22} aria-hidden="true" />
        <span>{room > 0 ? 'أضف صوراً أو اسحبها هنا' : 'اكتمل عدد الصور'}</span>
        <span className={styles.dropHint}>{liveItems(images).length} من {MAX_IMAGES} · JPG أو PNG أو WebP</span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <button type="button" className={styles.drop} disabled={room <= 0} onClick={() => setPickerOpen(true)}>
        <Images size={20} aria-hidden="true" />
        <span>اختيار من المكتبة</span>
      </button>
      <MediaPicker
        isOpen={pickerOpen} onClose={() => setPickerOpen(false)} usage="product" selection="multi" max={Math.max(room, 1)} title="اختيار صور الجهاز"
        onConfirm={(assets) => { setPickerOpen(false); actions.addFromLibrary(assets); onFilesAdded?.(); }}
      />
      {published && liveItems(images).length === 0 ? <span className={styles.confirmNote} role="status" data-testid="no-photo-warning">هذا الجهاز منشور بلا صورة، وسيظهر في المتجر بمساحة فارغة. أضف صورة واحدة على الأقل</span> : null}
      {confirm && !error ? <span className={styles.confirmNote} role="status">{confirm}</span> : null}
      {error ? <span className={styles.fieldError} role="alert">{error}</span> : null}
      {images.length > 0 ? (
        <ImageGrid items={images} selectedKey={selected} onMove={actions.move} onCover={actions.cover} onDelete={actions.remove} onUndo={actions.undo} onRetry={actions.retry} onSelect={setSelected} />
      ) : null}
      {sel ? <div ref={previewRef} tabIndex={-1}><FocalCropPreview item={sel} onChange={(c) => actions.patch(sel.key, c)} /></div> : null}
    </div>
  );
}
