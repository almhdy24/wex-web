import React from 'react';
import { formatSdg } from '../../../utils/formatters';
import ProductImage from '../../../components/common/ProductImage';
import { previewRows } from './specModel';
import { savingPreview } from './BasicsSection';
import { customerFinalPrice } from '../../../features/products/finalPrice';
import styles from './ProductForm.module.css';

const COND = { new: 'جديد', used_imported: 'مستعمل مستورد', refurbished: 'مجدد' };

/** Live "كما سيظهر للعميل" card: name, condition, SDG price, saving, card chips and public spec rows. */
export default function PreviewCard({ form, fields, rate, step, serverFinal, cover, grades }) {
  const sdg = customerFinalPrice({ aed: form.price_aed, rate, step, server: serverFinal });
  const saving = savingPreview(form.price_aed, form.compare_at_price, rate);
  const rows = previewRows(fields, form.specs);
  const chips = rows.filter((r) => r.card).slice(0, 3);
  const grade = grades.find((g) => g.value === form.condition_grade);
  const outOfStock = Number(form.stock_quantity) <= 0;
  return (
    <aside className={styles.preview} aria-label="كما سيظهر للعميل">
      <p className={styles.previewTitle}>كما سيظهر للعميل</p>
      <div className={styles.previewImg}>
        {cover ? <img src={cover.url} alt="" style={{ objectPosition: `${Math.round((cover.focal_x ?? 0.5) * 100)}% ${Math.round((cover.focal_y ?? 0.5) * 100)}%` }} /> : <ProductImage type={form.type === 'phone' ? 'phone' : form.type === 'accessory' ? 'accessory' : 'laptop'} alt="" />}
      </div>
      <h3 className={styles.previewName}>{form.name.trim() || 'اسم الجهاز'}</h3>
      <p className={styles.previewMeta}>{COND[form.condition]}{grade ? ` · ${grade.label}` : ''}</p>
      {chips.length ? <ul className={styles.chips}>{chips.map((c) => <li key={c.key}>{c.value}</li>)}</ul> : null}
      <p className={styles.previewPrice}>{sdg ? formatSdg(sdg) : 'لم يُدخل السعر بعد'}</p>
      {saving ? <p className={styles.previewSave}>خصم {saving.percent}%</p> : null}
      {outOfStock ? <p className={styles.previewMeta}>غير متوفر</p> : null}
      {rows.length ? (
        <dl className={styles.rows}>
          {rows.slice(0, 8).map((r) => <div key={r.key}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
        </dl>
      ) : null}
    </aside>
  );
}
