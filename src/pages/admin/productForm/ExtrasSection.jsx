import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import SegmentedControl from '../../../components/admin/SegmentedControl';
import FormField from './FormField';
import SpecFieldRenderer from './SpecFieldRenderer';
import { STATUSES } from './payload';
import { splitFields } from './specModel';
import { normalizeNumberInput } from './numberInput';
import styles from './ProductForm.module.css';

function IncludedItems({ value, onChange }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <>
      <div className={styles.tags}>
        {value.map((v) => (
          <span key={v} className={styles.tag}>{v}<button type="button" aria-label={`إزالة ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}><X size={14} aria-hidden="true" /></button></span>
        ))}
      </div>
      <div className={styles.copyRow}>
        <input id="f-included_items" className={styles.input} maxLength={60} value={text} placeholder="مثال: شاحن" onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" className={styles.linkBtn} onClick={add} disabled={!text.trim()}>أضف</button>
      </div>
    </>
  );
}

/** Section 5: warranty, included items, public notes, PRIVATE block, visibility, featured. */
export default function ExtrasSection({ confirm = new Set(), form, fields, errors, set, setSpec, setOther, onAddOption }) {
  const { privateFields, extraFields } = splitFields(fields, form.specs);
  const rend = (f) => (
    <SpecFieldRenderer key={f.key} field={f} specs={form.specs} error={errors[`spec_data.${f.key}`] || errors[`spec_data.${f.key}_other`]} onChange={setSpec} onOther={setOther} onAddOption={onAddOption} />
  );
  return (
    <>
      <div className={styles.grid2}>
        <FormField name="warranty_days" label="مدة الدعم بعد البيع (أيام)" error={errors.warranty_days} help="اتركه فارغاً إن لم تُحدد مدة">
          <input id="f-warranty_days" className={styles.input} inputMode="numeric" dir="ltr" value={form.warranty_days} onChange={(e) => set('warranty_days', normalizeNumberInput(e.target.value))} />
        </FormField>
        <FormField name="warranty_text" label="تفاصيل ما بعد البيع" error={errors.warranty_text}>
          <input id="f-warranty_text" className={styles.input} maxLength={191} value={form.warranty_text} onChange={(e) => set('warranty_text', e.target.value)} />
        </FormField>
      </div>
      {extraFields.length ? extraFields.map(rend) : (
        <FormField name="included_items" label="المرفقات" error={errors.included_items}>
          <IncludedItems value={form.included_items} onChange={(v) => set('included_items', v)} />
        </FormField>
      )}
      <FormField name="description" label="ملاحظات للعميل" error={errors.description} help="تظهر في صفحة المنتج">
        <textarea id="f-description" className={styles.input} rows={3} maxLength={2000} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </FormField>

      <fieldset className={`${styles.group} ${styles.private}`}>
        <legend className={styles.legend}><Lock size={14} aria-hidden="true" /> للإدارة فقط · لا تظهر للعملاء</legend>
        <div className={styles.grid2}>
          {privateFields.map(rend)}
          <FormField name="serial_number" label="الرقم التسلسلي" error={errors.serial_number} confirm={confirm.has('serial_number') ? 'راجعه قبل النشر' : null}>
            <input id="f-serial_number" className={styles.input} dir="ltr" maxLength={64} value={form.serial_number} onChange={(e) => set('serial_number', e.target.value)} />
          </FormField>
        </div>
        <FormField name="private_notes" label="ملاحظات خاصة" error={errors.private_notes}>
          <textarea id="f-private_notes" className={styles.input} rows={3} maxLength={2000} value={form.private_notes} onChange={(e) => set('private_notes', e.target.value)} />
        </FormField>
      </fieldset>

      <FormField name="status" label="الظهور" error={errors.status} help={STATUSES.find((s) => s.value === form.status)?.hint}>
        <SegmentedControl id="f-status" options={STATUSES} value={form.status} onChange={(v) => set('status', v)} ariaLabel="الظهور" />
      </FormField>
      <label className={styles.check}>
        <input type="checkbox" checked={form.is_featured} onChange={(e) => set('is_featured', e.target.checked)} />
        <span>عرض في الواجهة الرئيسية</span>
      </label>
    </>
  );
}
