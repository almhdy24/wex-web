import React from 'react';
import SpecFieldRenderer from './SpecFieldRenderer';
import CopySpecsPicker from './CopySpecsPicker';
import { splitFields, isFieldVisible } from './specModel';
import styles from './ProductForm.module.css';

/** Section 4: schema fields grouped (basic, cpu, memory, ...). Quick mode keeps required fields only. */
export default function SpecsSection({ form, fields, errors, setSpec, setOther, setSpecs, onAddOption, quick, schemaError, onRetry, onError }) {
  if (!form.type) return <p className={styles.muted}>اختر الفئة أولاً لتظهر مواصفاتها.</p>;
  if (form.type === 'accessory' && !form.subcategory) return <p className={styles.muted}>اختر نوع الملحق لتظهر مواصفاته.</p>;
  if (schemaError) {
    return <p className={styles.muted}>تعذر تحميل نموذج المواصفات. <button type="button" className={styles.linkBtn} onClick={onRetry}>أعد التحميل</button></p>;
  }
  const { groups } = splitFields(fields, form.specs);
  const keep = (f) => isFieldVisible(f, form.specs) && (!quick || f.required);
  const shown = groups.map((g) => ({ ...g, fields: g.fields.filter(keep) })).filter((g) => g.fields.length);
  if (!shown.length) return <p className={styles.muted}>لا توجد مواصفات لهذا النوع.</p>;
  return (
    <>
      {shown.map((g) => (
        <fieldset key={g.key} className={styles.group}>
          <legend className={styles.legend}>{g.label}</legend>
          <div className={styles.grid2}>
            {g.fields.map((f) => (
              <div key={f.key} className={f.type === 'multiselect' || f.type === 'select' || f.type === 'textarea' ? styles.span2 : undefined}>
                <SpecFieldRenderer field={f} specs={form.specs} error={errors[`spec_data.${f.key}`] || errors[`spec_data.${f.key}_other`]} onChange={setSpec} onOther={setOther} onAddOption={onAddOption} />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {!quick ? <CopySpecsPicker type={form.type} subcategory={form.subcategory} fields={fields} onCopy={setSpecs} onError={onError} /> : null}
    </>
  );
}
