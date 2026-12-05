import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { adminApi } from '../../../api/admin';
import Picker from '../../../components/admin/Picker';
import { MAX_WHATSAPP, validateActionValue, whatsappMessageWith } from './promoLogic';
import styles from '../AdminPromotions.module.css';

const toRows = (res) => {
  const d = res?.data;
  if (Array.isArray(d)) return d;
  return Array.isArray(d?.items) ? d.items : [];
};

function useOptions(load, map) {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    let ok = true;
    load().then((res) => { if (ok) setOptions(toRows(res).map(map).filter((o) => o.value)); }).catch(() => {});
    return () => { ok = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return options;
}

const productOption = (p) => ({ value: String(p.slug || p.id), label: p.name || p.title || String(p.slug || p.id), id: p.id });
const categoryOption = (c) => ({ value: String(c.slug || c.id), label: c.name_ar || c.name || String(c.slug || c.id) });

/**
 * The value editor of a banner action. Admins pick a product or a category from a searchable list; they never type an
 * id or a slug. URL is validated (https), WhatsApp is a message with an "add a product name" helper.
 */
export default function ActionPicker({ type, value, onChange, error, invalidClass }) {
  const products = useOptions(() => adminApi.getProducts({ per_page: 100 }), productOption);
  const categories = useOptions(() => adminApi.getCategories(), categoryOption);
  const [touched, setTouched] = useState(false);
  const inline = error || (touched ? validateActionValue(type, value) : '');
  const productRows = useMemo(() => {
    const has = products.some((o) => o.value === String(value));
    return type === 'product' && value && !has ? [{ value: String(value), label: String(value) }, ...products] : products;
  }, [products, type, value]);
  const categoryRows = useMemo(() => {
    const has = categories.some((o) => o.value === String(value));
    return type === 'category' && value && !has ? [{ value: String(value), label: String(value) }, ...categories] : categories;
  }, [categories, type, value]);

  let control = null;
  if (type === 'product') {
    control = <Picker ariaLabel="المنتج" placeholder="اختر المنتج" searchPlaceholder="ابحث باسم المنتج" options={productRows} value={value} invalid={Boolean(inline)} onChange={(v) => { setTouched(true); onChange(v); }} />;
  } else if (type === 'category') {
    control = <Picker ariaLabel="القسم" placeholder="اختر القسم" options={categoryRows} value={value} invalid={Boolean(inline)} onChange={(v) => { setTouched(true); onChange(v); }} />;
  } else if (type === 'url') {
    control = (
      <input className={`${styles.input} ${inline ? invalidClass : ''}`} type="url" inputMode="url" dir="ltr" placeholder="https://" value={value}
        onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={Boolean(inline) || undefined} />
    );
  } else if (type === 'filter') {
    control = <input className={`${styles.input} ${inline ? invalidClass : ''}`} value={value} placeholder="مثال: لابتوب للألعاب" onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)} />;
  } else if (type === 'whatsapp') {
    control = (
      <>
        <textarea className={`${styles.textarea} ${inline ? invalidClass : ''}`} rows={3} value={value} placeholder="مرحباً، أريد الاستفسار عن هذا العرض"
          onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={Boolean(inline) || undefined} />
        <div className={styles.helperRow}>
          <span className={styles.note}>إضافة اسم منتج إلى الرسالة</span>
          <Picker ariaLabel="إضافة اسم منتج إلى الرسالة" placeholder="اختر منتجاً" options={products} value=""
            onChange={(_, opt) => { if (opt?.label) onChange(whatsappMessageWith(value, opt.label)); }} />
        </div>
        <span className={styles.count}>{String(value || '').length}/{MAX_WHATSAPP}</span>
      </>
    );
  }
  if (!control) return null;
  return (
    <div className={styles.field}>
      <span className={styles.label}>
        {{ product: 'المنتج', category: 'القسم', filter: 'كلمة البحث', url: 'الرابط', whatsapp: 'نص رسالة واتساب' }[type]}
        <span className={styles.req} aria-hidden="true"> *</span>
      </span>
      {control}
      {inline ? <span className={styles.error} role="alert">{inline}</span> : null}
    </div>
  );
}
ActionPicker.propTypes = {
  type: PropTypes.string.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  error: PropTypes.string,
  invalidClass: PropTypes.string,
};
ActionPicker.defaultProps = { value: '', error: '', invalidClass: '' };
