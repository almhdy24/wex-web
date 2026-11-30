import React, { useCallback, useEffect, useRef, useState } from 'react';
import Sheet from '../../components/common/Sheet';
import useKeyboardOpen from '../../pages/admin/productForm/useKeyboardOpen';
import MediaBrowser from './MediaBrowser';
import CropPreview from './CropPreview';
import { resolveSelected, usageSpec } from './mediaLogic';
import styles from './media.module.css';

/**
 * Shared library picker. Bottom sheet on phones, centred modal from 768px (Sheet), focus trap, Esc, focus restore.
 * single: hero, promotion, brand. multi: product photos (pass max = free slots).
 * @param {{isOpen:boolean,onClose:()=>void,onConfirm:(assets:object[])=>void,selection?:'single'|'multi',max?:number,
 *   usage?:'product'|'hero'|'promo'|'brand',initial?:object[],title?:string,confirmLabel?:string}} props
 */
export default function MediaPicker({
  isOpen, onClose, onConfirm, selection = 'single', max = 1, usage = 'product', initial = [], title = 'مكتبة الصور', confirmLabel,
}) {
  const [ids, setIds] = useState([]);
  const known = useRef(new Map());
  const backRef = useRef(null);
  const keyboard = useKeyboardOpen();
  const spec = usageSpec(usage);

  useEffect(() => {
    if (!isOpen) return;
    known.current = new Map(initial.map((a) => [a.id, a]));
    setIds(initial.map((a) => a.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const onKnown = useCallback((items) => items.forEach((a) => known.current.set(a.id, a)), []);
  const onSelected = useCallback((next, asset) => {
    if (asset) known.current.set(asset.id, asset);
    setIds(next);
  }, []);

  const chosen = resolveSelected(ids, Array.from(known.current.values()));
  const handleClose = () => { if (backRef.current?.()) return; onClose?.(); };
  const confirm = () => onConfirm?.(chosen);
  const noun = selection === 'multi' ? `${ids.length} صور` : 'الصورة';

  const footer = (
    <div className={styles.footerCol}>
      {!keyboard && chosen.length > 0 ? (
        selection === 'single' ? (
          <CropPreview asset={chosen[0]} usage={usage} className={styles.cropSingle} showNote={false} />
        ) : (
          <div className={styles.cropRow} aria-label="الصور المحددة">
            {chosen.map((a) => <div key={a.id} className={styles.cropItem}><CropPreview asset={a} usage={usage} showNote={false} /></div>)}
          </div>
        )
      ) : null}
      <p className={styles.hint} aria-live="polite">
        {ids.length === 0 ? 'لم تحدد صورة بعد.' : `تم تحديد ${noun}. تُقص الصورة بنسبة ${spec.label} (${spec.name}).`}
        {selection === 'multi' ? ` الحد الأقصى ${max}.` : ''}
      </p>
      <div className={styles.footerBtns}>
        <button type="button" className={styles.btn} onClick={onClose}>إلغاء</button>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={confirm} disabled={ids.length === 0}>
          {confirmLabel || (selection === 'multi' ? 'إضافة المحدد' : 'استخدام الصورة')}
        </button>
      </div>
    </div>
  );

  return (
    <Sheet elevated isOpen={isOpen} onClose={handleClose} title={title} footer={footer} className={styles.pickerSheet}>
      <MediaBrowser
        mode="pick" selection={selection} max={max} usage={usage} selectedIds={ids}
        onSelectedChange={onSelected} onKnownChange={onKnown} backRef={backRef} active={isOpen}
      />
    </Sheet>
  );
}
