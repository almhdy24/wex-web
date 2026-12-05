import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import { adminApi } from '../../../api/admin';
import { copyableSpecs } from './specModel';
import styles from './ProductForm.module.css';
import Picker from '../../../components/admin/Picker';

/** "نسخ المواصفات من جهاز سابق": lists recent devices of the same type; copies only schema-valid, public keys. */
export default function CopySpecsPicker({ type, subcategory, fields, onCopy, onError }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setOpen(true);
    if (items) return;
    try {
      const res = await adminApi.getProducts({ type, subcategory: subcategory || undefined, per_page: 30 });
      setItems(res.data || []);
    } catch (e) {
      onError?.(e);
      setItems([]);
    }
  };
  const pick = async (id) => {
    if (!id) return;
    setBusy(true);
    try {
      const res = await adminApi.getProduct(id);
      onCopy(copyableSpecs(res.data?.spec_data, fields));
      setOpen(false);
    } catch (e) {
      onError?.(e);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" className={styles.linkBtn} onClick={load}>
        <Copy size={16} aria-hidden="true" /> نسخ المواصفات من جهاز سابق
      </button>
    );
  }
  return (
    <div className={styles.copyRow}>
      <Picker
        ariaLabel="اختر جهازاً"
        disabled={busy || !items}
        value=""
        placeholder={items ? (items.length ? 'اختر جهازاً' : 'لا توجد أجهزة سابقة') : 'جارٍ التحميل...'}
        searchPlaceholder="ابحث باسم الجهاز"
        options={(items || []).map((p) => ({ value: String(p.id), label: p.name }))}
        onChange={(v) => v && pick(v)}
      />
      <button type="button" className={styles.linkBtn} onClick={() => setOpen(false)}>إلغاء</button>
    </div>
  );
}
