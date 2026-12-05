import React, { useState } from 'react';
import SpecFieldRenderer from './SpecFieldRenderer';
import CopySpecsPicker from './CopySpecsPicker';
import { splitFields, isFieldVisible } from './specModel';
import { isEmptyValue } from './specModel';
import { schemaDiagnostics } from './schemaShape';
import styles from './ProductForm.module.css';

/** Fields every person fills for a device stay in view; the rest sit under one collapsed "More details" row. */
export const ALWAYS_SHOWN = ['cpu_model', 'gpu_model', 'color', 'os'];
export const isPrimaryField = (f) => Boolean(f.required || f.show_on_card || f.filterable || ALWAYS_SHOWN.includes(f.key));

/** Section 4: schema fields grouped (basic, cpu, memory, ...). Quick mode keeps required fields only. */
export default function SpecsSection({ form, fields, errors, setSpec, setOther, setSpecs, onAddOption, quick, schemaError, schemaReady = true, unknownKeys = [], onRetry, onError, defaults = {} }) {
  const [moreOpen, setMoreOpen] = useState(false);
  if (!schemaReady) return <p className={styles.muted} role="status">جارٍ تحميل نموذج المواصفات...</p>;
  if (!form.type) return <p className={styles.muted}>اختر الفئة أولاً لتظهر مواصفاتها.</p>;
  if (form.type === 'accessory' && !form.subcategory) return <p className={styles.muted}>اختر نوع الملحق لتظهر مواصفاته.</p>;
  if (schemaError) {
    return <p className={styles.muted}>تعذر تحميل نموذج المواصفات. <button type="button" className={styles.linkBtn} onClick={onRetry}>أعد التحميل</button></p>;
  }
  const { groups } = splitFields(fields, form.specs);
  const keep = (f) => isFieldVisible(f, form.specs) && (!quick || f.required);
  const shown = groups.map((g) => ({ ...g, fields: g.fields.filter(keep) })).filter((g) => g.fields.length);
  if (!shown.length) return <p className={styles.muted}>لا توجد مواصفات لهذا النوع.</p>;
  const diag = schemaDiagnostics(fields);
  const errOf = (f) => errors[`spec_data.${f.key}`] || errors[`spec_data.${f.key}_other`];
  const render = (f) => (
    <div key={f.key} className={f.type === 'multiselect' || f.type === 'select' || f.type === 'textarea' || f.key.endsWith('_model') ? styles.span2 : undefined}>
      <SpecFieldRenderer field={f} fields={fields} specs={form.specs} error={errOf(f)} productType={form.type} lastValue={defaults.specs?.[f.key]} onChange={setSpec} onOther={setOther} onPatch={setSpecs} onAddOption={onAddOption} />
    </div>
  );
  const primary = shown.map((g) => ({ ...g, fields: g.fields.filter(isPrimaryField) })).filter((g) => g.fields.length);
  const rest = quick ? [] : shown.map((g) => ({ ...g, fields: g.fields.filter((f) => !isPrimaryField(f)) })).filter((g) => g.fields.length);
  const restFields = rest.flatMap((g) => g.fields);
  const filled = restFields.filter((f) => !isEmptyValue(form.specs[f.key]) || form.specs[f.key] === false).length;
  const open = moreOpen || restFields.some((f) => errOf(f));
  const groupEl = (g) => (
    <fieldset key={g.key} className={styles.group}>
      <legend className={styles.legend}>{g.label}</legend>
      <div className={styles.grid2}>{g.fields.map(render)}</div>
    </fieldset>
  );
  return (
    <>
      {diag.legacy || diag.fallbackKeys.length ? (
        <p className={styles.muted} role="status" data-testid="schema-diag">
          {diag.legacy ? 'الخادم أرسل نموذج المواصفات بالصيغة القديمة، وتم تحويله تلقائياً. ' : ''}
          {diag.fallbackKeys.length ? `قوائم الخيارات التالية جاهزة من التطبيق لأن الخادم لم يرسلها: ${diag.fallbackKeys.join('، ')}.` : ''}
        </p>
      ) : null}
      {unknownKeys.length ? <p className={styles.muted} role="status">تحتوي هذه البيانات على قيم قديمة لن تُحفظ لأن النموذج الحالي لا يعرفها: {unknownKeys.join('، ')}</p> : null}
      {primary.map(groupEl)}
      {rest.length ? (
        <>
          <button type="button" className={styles.moreRow} aria-expanded={open} aria-controls="specs-more" onClick={() => setMoreOpen(!open)}>
            <span>تفاصيل إضافية</span>
            <span className={styles.moreCount}>{filled ? `${filled} من ${restFields.length}` : restFields.length}</span>
          </button>
          <div id="specs-more" hidden={!open}>{rest.map(groupEl)}</div>
        </>
      ) : null}
      {!quick ? <CopySpecsPicker type={form.type} subcategory={form.subcategory} fields={fields} onCopy={setSpecs} onError={onError} /> : null}
    </>
  );
}
