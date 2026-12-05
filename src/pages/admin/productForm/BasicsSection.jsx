import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import Picker from '../../../components/admin/Picker';
import SegmentedControl from '../../../components/admin/SegmentedControl';
import { formatSdg } from '../../../utils/formatters';
import { customerFinalPrice } from '../../../features/products/finalPrice';
import FormField from './FormField';
import { CONDITIONS } from './payload';
import { normalizeNumberInput } from './numberInput';
import { suggestSku } from './formLogic';
import styles from './ProductForm.module.css';

const num = (v) => (v === '' || v == null ? 0 : Number(v));

/** Live saving preview: percent off and SDG amounts from the AED prices and the current rate. */
export function savingPreview(price, compare, rate) {
  const p = num(price);
  const c = num(compare);
  if (!(p > 0) || !(c > p)) return null;
  return { percent: Math.round(((c - p) / c) * 100), saveSdg: rate ? Math.round((c - p) * rate) : null };
}

export const PRICE_STEPS = [-50, -10, 10, 50];
const COPY_NOTE = 'راجعه قبل النشر';

/** Section 2: brand, model, editable title, price (+quick adjust) and stock; the rest sits under "More details". */
export default function BasicsSection({ form, errors, set, setSpec, brands, onAddBrand, hasModel, nameWarn, onNameEdit, rate, step, serverFinal, grades, quick, confirm = new Set() }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreErr = ['compare_at_price', 'sku', 'condition', 'condition_grade'].some((k) => errors[k]);
  const open = moreOpen || moreErr;
  const brandName = brands.find((b) => String(b.id) === String(form.brand_id))?.name || form.brand_text || '';
  const sku = form.sku ? '' : suggestSku(brandName, form.specs.model);
  const adjust = (d) => set('price_aed', String(Math.max(1, num(form.price_aed) + d)));
  const brandOptions = brands.map((b) => ({ value: String(b.id), label: b.name }));
  const saving = savingPreview(form.price_aed, form.compare_at_price, rate);
  const sdg = customerFinalPrice({ aed: form.price_aed, rate, step, server: serverFinal });
  const grade = grades.find((g) => g.value === form.condition_grade);
  const stockStep = (d) => set('stock_quantity', Math.max(0, num(form.stock_quantity) + d));

  return (
    <div className={styles.grid2}>
      <FormField name="brand_id" label="الماركة" error={errors.brand_id}>
        <Picker
          id="f-brand_id"
          options={brandOptions}
          value={form.brand_id}
          ariaLabel="الماركة"
          placeholder="اختر الماركة"
          searchPlaceholder="ابحث عن ماركة أو اكتب اسماً جديداً"
          createLabel="إضافة ماركة"
          invalid={Boolean(errors.brand_id)}
          onCreate={onAddBrand}
          onChange={(v, o) => { set('brand_id', v); set('brand_text', o?.label || ''); }}
        />
      </FormField>

      {hasModel ? (
        <FormField name="spec_data.model" label="الموديل" error={errors['spec_data.model']}>
          <input id="f-spec_data-model" className={styles.input} maxLength={80} value={form.specs.model ?? ''} onChange={(e) => setSpec('model', e.target.value)} />
        </FormField>
      ) : null}

      <div className={styles.span2}>
        <FormField name="name" label="اسم الجهاز كما سيظهر" required error={errors.name} warn={nameWarn} confirm={confirm.has('name') ? COPY_NOTE : null} help="يُبنى من الماركة والموديل والمواصفات الأساسية ويمكنك تعديله">
          <input id="f-name" className={styles.input} autoComplete="off" enterKeyHint="next" maxLength={191} value={form.name} onChange={(e) => onNameEdit(e.target.value)} />
        </FormField>
      </div>

      <FormField name="price_aed" label="السعر بالدرهم" required error={errors.price_aed} help={sdg ? `السعر النهائي للعميل: ${formatSdg(sdg)}` : 'رقم صحيح بدون كسور'}>
        <input id="f-price_aed" aria-required="true" aria-invalid={errors.price_aed ? true : undefined} className={styles.input} autoComplete="off" enterKeyHint="next" inputMode="numeric" pattern="[0-9]*" dir="ltr" value={form.price_aed} onChange={(e) => set('price_aed', normalizeNumberInput(e.target.value))} />
        <div className={styles.quickRow} role="group" aria-label="تعديل السعر">
          {PRICE_STEPS.map((d) => (
            <button key={d} type="button" className={styles.quickChip} onClick={() => adjust(d)}>{d > 0 ? `+${d}` : `−${Math.abs(d)}`}</button>
          ))}
        </div>
      </FormField>

      <FormField name="stock_quantity" label="الكمية في المخزون" required error={errors.stock_quantity} confirm={confirm.has('stock_quantity') ? COPY_NOTE : null}>
        <div className={styles.stepRow}>
          <button type="button" className={styles.stepBtn} aria-label="إنقاص الكمية" onClick={() => stockStep(-1)}><Minus size={18} aria-hidden="true" /></button>
          <input id="f-stock_quantity" className={`${styles.input} ${styles.center}`} inputMode="numeric" pattern="[0-9]*" dir="ltr" value={form.stock_quantity} onChange={(e) => set('stock_quantity', normalizeNumberInput(e.target.value))} />
          <button type="button" className={styles.stepBtn} aria-label="زيادة الكمية" onClick={() => stockStep(1)}><Plus size={18} aria-hidden="true" /></button>
        </div>
      </FormField>

      {!quick ? (
        <div className={styles.span2}>
          <button type="button" className={styles.moreRow} aria-expanded={open} aria-controls="basics-more" onClick={() => setMoreOpen(!open)}>
            <span>تفاصيل إضافية</span>
            <span className={styles.moreCount}>السعر قبل الخصم · الرمز · الحالة · الجودة</span>
          </button>
          <div id="basics-more" hidden={!open} className={styles.grid2}>
            <FormField name="compare_at_price" label="السعر قبل الخصم" error={errors.compare_at_price} help={saving ? `خصم ${saving.percent}%${saving.saveSdg ? ` · توفير نحو ${formatSdg(saving.saveSdg)}` : ''}` : 'اتركه فارغاً إن لم يوجد خصم'}>
              <input id="f-compare_at_price" className={styles.input} autoComplete="off" enterKeyHint="next" inputMode="numeric" pattern="[0-9]*" dir="ltr" value={form.compare_at_price} onChange={(e) => set('compare_at_price', normalizeNumberInput(e.target.value))} />
            </FormField>
            <FormField name="sku" label="رمز المنتج (SKU)" error={errors.sku} confirm={confirm.has('sku') ? COPY_NOTE : null} help="اختياري ويجب ألا يتكرر">
              <input id="f-sku" aria-invalid={errors.sku ? true : undefined} className={styles.input} dir="ltr" autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="next" maxLength={64} value={form.sku} onChange={(e) => set('sku', e.target.value)} />
              {sku ? <button type="button" className={`${styles.quickChip} ${styles.suggest}`} onClick={() => set('sku', sku)}>{sku}</button> : null}
            </FormField>
            <div className={styles.span2}>
              <FormField name="condition" label="الحالة" required error={errors.condition}>
                <SegmentedControl id="f-condition" options={CONDITIONS} value={form.condition} onChange={(v) => set('condition', v)} ariaLabel="الحالة" invalid={Boolean(errors.condition)} />
              </FormField>
            </div>
            <div className={styles.span2}>
              <FormField name="condition_grade" label="درجة الجودة" error={errors.condition_grade} help={grade?.explain || 'تظهر للعميل مع شرح قصير'}>
                <SegmentedControl id="f-condition_grade" options={grades.map((g) => ({ value: g.value, label: g.label }))} value={form.condition_grade} onChange={(v) => set('condition_grade', v)} ariaLabel="درجة الجودة" clearable />
              </FormField>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
