import React from 'react';
import { Minus, Plus } from 'lucide-react';
import SegmentedControl from '../../../components/admin/SegmentedControl';
import ChipMultiSelect from '../../../components/admin/ChipMultiSelect';
import Combobox from '../../../components/admin/Combobox';
import InlineAddOption from '../../../components/admin/InlineAddOption';
import { normalizeNumberInput } from './numberInput';
import { OTHER, OTHER_SUFFIX, selectableOptions, selectsOther, normalizerHint } from './specModel';
import styles from './SpecFields.module.css';

export const fieldDomId = (key) => `f-${String(key).replace(/[.]/g, '-')}`;
const SEGMENTED_MAX = 6;
const norm = (t) => String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');

function NumberInput({ field, value, onChange, id, invalid, required, describedBy }) {
  const step = (d) => {
    const cur = value === '' || value == null ? (field.min ?? 0) - (d > 0 ? 0 : -d) : Number(value);
    let n = (Number.isFinite(cur) ? cur : 0) + d;
    if (field.min != null) n = Math.max(field.min, n);
    if (field.max != null) n = Math.min(field.max, n);
    onChange(n);
  };
  return (
    <div className={styles.numberRow}>
      <button type="button" className={styles.step} aria-label="إنقاص" onClick={() => step(-1)}><Minus size={16} aria-hidden="true" /></button>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        dir="ltr"
        className={styles.input}
        value={value ?? ''}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(normalizeNumberInput(e.target.value))}
      />
      <button type="button" className={styles.step} aria-label="زيادة" onClick={() => step(1)}><Plus size={16} aria-hidden="true" /></button>
      {field.unit ? <span className={styles.unit}>{field.unit}</span> : null}
    </div>
  );
}

/**
 * One schema field -> its control. value/onChange use the spec_data shapes (see specModel.js):
 * multiselect = array, select = string, number, range {min,max}, boolean. `onOther(key, text)` writes `<key>_other`;
 * `onAddOption(field, label)` persists a custom option and resolves {value,label}.
 */
export default function SpecFieldRenderer({ field, specs = {}, onChange, onOther, onAddOption, error }) {
  const id = fieldDomId(`spec_data.${field.key}`);
  const value = specs[field.key];
  const invalid = Boolean(error);
  const hint = normalizerHint(field);
  const noteId = `note-${id}`;
  const note = error || hint || field.help;
  const opts = selectableOptions(field, value);
  const other = selectsOther(field, value);
  const set = (v) => onChange(field.key, v);
  const addOption = onAddOption
    ? async (label) => {
        // an option with the same label already exists: select it instead of creating a duplicate
        const dup = (field.options || []).find((x) => norm(x.label) === norm(label));
        const o = dup || (await onAddOption(field, label));
        if (!o || o.value === undefined) return;
        if (field.type === 'multiselect') set((cur) => [...new Set([...(Array.isArray(cur) ? cur : []), String(o.value)])]);
        else set(String(o.value));
      }
    : null;
  const optionsWithOther = field.allow_other ? [...opts, { value: OTHER, label: 'أخرى' }] : opts;

  let control;
  switch (field.type) {
    case 'multiselect':
      control = (
        <ChipMultiSelect id={id} options={optionsWithOther} value={value} onChange={set} ariaLabel={field.label} invalid={invalid}>
          {addOption ? <InlineAddOption onAdd={addOption} label="خيار آخر" /> : null}
        </ChipMultiSelect>
      );
      break;
    case 'select':
      control = (
        <>
          {optionsWithOther.length > SEGMENTED_MAX ? (
            <Combobox id={id} options={optionsWithOther} value={value ?? ''} onChange={(v) => set(v)} ariaLabel={field.label} invalid={invalid} placeholder="اختر أو ابحث" />
          ) : (
            <SegmentedControl id={id} options={optionsWithOther} value={value} onChange={set} ariaLabel={field.label} clearable invalid={invalid} />
          )}
          {addOption ? <div className={styles.addRow}><InlineAddOption onAdd={addOption} label="خيار آخر" /></div> : null}
        </>
      );
      break;
    case 'boolean':
      control = (
        <SegmentedControl
          id={id}
          ariaLabel={field.label}
          clearable
          options={[{ value: 'true', label: 'نعم' }, { value: 'false', label: 'لا' }]}
          value={value === true ? 'true' : value === false ? 'false' : ''}
          onChange={(v) => set(v === '' ? '' : v === 'true')}
        />
      );
      break;
    case 'number':
      control = <NumberInput field={field} value={value} onChange={set} id={id} invalid={invalid} required={field.required} describedBy={note ? noteId : undefined} />;
      break;
    case 'range':
      control = (
        <div className={styles.rangeRow} id={id}>
          {['min', 'max'].map((k) => (
            <label key={k} className={styles.rangeCell}>
              <span>{k === 'min' ? 'من' : 'إلى'}</span>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                autoComplete="off"
                className={styles.input}
                value={value?.[k] ?? ''}
                aria-invalid={invalid || undefined}
                onChange={(e) => set({ ...(value || {}), [k]: normalizeNumberInput(e.target.value) })}
              />
            </label>
          ))}
          {field.unit ? <span className={styles.unit}>{field.unit}</span> : null}
        </div>
      );
      break;
    case 'textarea':
      control = <textarea id={id} className={styles.input} rows={3} maxLength={field.max_length || 2000} value={value ?? ''} aria-invalid={invalid || undefined} aria-required={field.required || undefined} aria-describedby={note ? noteId : undefined} onChange={(e) => set(e.target.value)} />;
      break;
    default:
      control = <input id={id} className={styles.input} autoComplete="off" enterKeyHint="next" maxLength={field.max_length || 120} value={value ?? ''} aria-invalid={invalid || undefined} aria-required={field.required || undefined} aria-describedby={note ? noteId : undefined} onChange={(e) => set(e.target.value)} />;
  }

  const otherErr = error && String(error).startsWith('اكتب');
  return (
    <div id={`field-${id}`} className={`${styles.field} ${invalid ? styles.invalid : ''}`} data-field={`spec_data.${field.key}`}>
      <label htmlFor={id} className={styles.label}>
        {field.label}
        {field.required ? <span className={styles.req} aria-hidden="true">*</span> : null}
      </label>
      {control}
      {other ? (
        <input
          id={fieldDomId(`spec_data.${field.key}${OTHER_SUFFIX}`)}
          className={styles.input}
          maxLength={80}
          placeholder="اكتب القيمة"
          aria-label={`${field.label}: قيمة أخرى`}
          value={specs[field.key + OTHER_SUFFIX] ?? ''}
          aria-invalid={otherErr || undefined}
          onChange={(e) => onOther?.(field.key, e.target.value)}
        />
      ) : null}
      {error ? <span id={noteId} className={styles.error} role="alert">{error}</span> : note ? <span id={noteId} className={styles.help}>{hint ? `${hint}${field.help ? ` · ${field.help}` : ''}` : field.help}</span> : null}
    </div>
  );
}
