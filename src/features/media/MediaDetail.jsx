import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import CropPreview from './CropPreview';
import { classifyDeleteError, formatBytes, previewUrl, usageSentence } from './mediaLogic';
import styles from './media.module.css';

const TYPE_LABELS = {
  product: 'منتج', hero_slide: 'شريحة العرض الرئيسية', promotion: 'عرض ترويجي', announcement: 'إعلان', brand: 'ماركة', page: 'صفحة',
};
const usageLine = (u) => `${TYPE_LABELS[u.type] || u.type}${u.label ? `: ${u.label}` : ''}`;

/**
 * One asset: preview at the usage ratio, usage list, inline alt text, soft delete with inline confirm.
 * The confirm is inline (not a nested dialog) so Esc and focus trapping stay with one layer.
 */
export default function MediaDetail({ asset, usage, picking, selected, onToggleSelect, onBack, onChanged, onDeleted }) {
  const { apiError, success, actionToast } = useToast();
  const [alt, setAlt] = useState(asset.alt_ar || '');
  const [savingAlt, setSavingAlt] = useState(false);
  const [uses, setUses] = useState(null);
  const [usesError, setUsesError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [blocked, setBlocked] = useState(null); // usage lines from a 409
  const heading = useRef(null);
  const altId = `media-alt-${asset.id}`;

  useEffect(() => { heading.current?.focus?.(); }, [asset.id]);
  useEffect(() => {
    let ok = true;
    setUses(null);
    setUsesError(false);
    adminApi.getMedia(asset.id).then((res) => { if (ok) setUses(Array.isArray(res?.data?.usage) ? res.data.usage : []); }).catch(() => { if (ok) setUsesError(true); });
    return () => { ok = false; };
  }, [asset.id]);

  const saveAlt = async () => {
    if (alt === (asset.alt_ar || '')) return;
    setSavingAlt(true);
    try {
      const res = await adminApi.updateMedia(asset.id, { alt_ar: alt.trim() });
      onChanged?.({ ...asset, ...(res?.data || {}), alt_ar: res?.data?.alt_ar ?? alt.trim() });
      success('تم حفظ وصف الصورة');
    } catch (e) {
      apiError(e, 'تعذر حفظ وصف الصورة');
    } finally {
      setSavingAlt(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteMedia(asset.id);
      onDeleted?.(asset);
      actionToast('نُقلت الصورة إلى المحذوفات', {
        label: 'تراجع',
        onClick: async () => {
          try {
            await adminApi.restoreMedia(asset.id);
            onDeleted?.(asset, { restored: true });
            success('تمت استعادة الصورة');
          } catch (e) {
            apiError(e, 'تعذرت استعادة الصورة');
          }
        },
      });
    } catch (e) {
      const c = classifyDeleteError(e);
      if (c.kind === 'in_use') {
        setBlocked(c.lines);
        setConfirming(false);
      } else {
        apiError(e, 'تعذر حذف الصورة');
        setConfirming(false);
      }
    } finally {
      setDeleting(false);
    }
  };

  const useLines = uses ? uses.map(usageLine) : [];
  const dirty = alt !== (asset.alt_ar || '');

  return (
    <div className={styles.detail}>
      <button type="button" className={styles.btn} onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ArrowRight size={18} aria-hidden="true" />
        <span>رجوع إلى المكتبة</span>
      </button>
      <h3 className={styles.detailTitle} ref={heading} tabIndex={-1}>{asset.title || asset.original_name || `صورة ${asset.id}`}</h3>
      {picking ? <CropPreview asset={asset} usage={usage} /> : <img className={styles.detailImg} src={previewUrl(asset)} alt={asset.alt_ar || ''} />}

      <dl className={styles.meta}>
        <dt>الأبعاد</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{asset.width} × {asset.height}</dd>
        <dt>الحجم</dt><dd>{formatBytes(asset.bytes)}</dd>
        <dt>الاستخدام</dt>
        <dd>
          {usesError ? 'تعذر تحميل أماكن الاستخدام.' : uses === null ? 'جارٍ التحميل' : useLines.length === 0 ? 'غير مستخدمة' : (
            <ul className={styles.usageList}>{useLines.map((l) => <li key={l}>{l}</li>)}</ul>
          )}
        </dd>
      </dl>

      <div className={styles.field2}>
        <label className={styles.fieldLabel} htmlFor={altId}>وصف الصورة لقارئات الشاشة</label>
        <input id={altId} className={styles.input} value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveAlt(); } }} />
        <p className={styles.hint}>جملة قصيرة تصف ما في الصورة. تظهر لمن يستخدم قارئ الشاشة وعند تعذر تحميل الصورة.</p>
        <button type="button" className={styles.btn} onClick={saveAlt} disabled={!dirty || savingAlt}>{savingAlt ? 'جارٍ الحفظ' : 'حفظ الوصف'}</button>
      </div>

      {blocked ? (
        <div className={styles.alert} role="alert">
          <strong>تعذر الحذف.</strong> {usageSentence(blocked)}
          <p className={styles.hint}>أزل الصورة من هذه الأماكن أولاً ثم أعد المحاولة.</p>
        </div>
      ) : null}

      {confirming ? (
        <div className={styles.confirmBox} role="group" aria-label="تأكيد حذف الصورة">
          <p style={{ margin: 0 }}>تُنقل الصورة إلى المحذوفات ويمكن استعادتها خلال 30 يوماً. هل تريد المتابعة؟</p>
          <div className={styles.row}>
            <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={remove} disabled={deleting} autoFocus>{deleting ? 'جارٍ الحذف' : 'نعم، احذف الصورة'}</button>
            <button type="button" className={styles.btn} onClick={() => setConfirming(false)} disabled={deleting}>إلغاء</button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          {picking ? (
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => onToggleSelect?.(asset)}>
              {selected ? 'إلغاء تحديد الصورة' : 'تحديد هذه الصورة'}
            </button>
          ) : null}
          <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => { setBlocked(null); setConfirming(true); }}>
            <Trash2 size={16} aria-hidden="true" />
            <span>حذف الصورة</span>
          </button>
        </div>
      )}
    </div>
  );
}
