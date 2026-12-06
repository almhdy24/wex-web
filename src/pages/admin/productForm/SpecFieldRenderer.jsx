import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import SegmentedControl from '../../../components/admin/SegmentedControl';
import ChipMultiSelect from '../../../components/admin/ChipMultiSelect';
import Picker from '../../../components/admin/Picker';
import InlineAddOption from '../../../components/admin/InlineAddOption';
import { normalizeNumberInput } from './numberInput';
import { normalizeField } from './schemaShape';
import { CATALOG_KEYS, catalogOptions, catalogPatch, catalogSummary } from '../../../data/laptopCatalog';
import { OTHER, OTHER_SUFFIX, selectableOptions, selectsOther, normalizerHint } from './specModel';
import { customChips, patchFor } from './customOptions';
import styles from './SpecFields.module.css';

export const fieldDomId = (key) => `f-${String(key).replace(/[.]/g, '-')}`;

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

const PICK_OTHER = 'other';

/**
 * Processor / graphics model: a picker over the small catalog (narrowed by the chosen family), so there is nothing to
 * type for known models. An unknown model is typed through "other" and stored as plain text. Picking a known model
 * fills the related fields the schema has (family, generation, cores, base speed).
 */
function CatalogModelField({ field, kind, specs, id, invalid, onChange, onPatch, fields }) {
  const value = String(specs[field.key] ?? '');
  const options = catalogOptions(kind, specs);
  const known = options.some((o) => o.value === value);
  const [forceOther, setForceOther] = useState(false);
  const typing = forceOther || (value !== '' && !known && !catalogOptions(kind, {}).some((o) => o.value === value));
  const summary = catalogSummary(kind, value);
  return (
    <>
      <Picker
        id={id}
        options={options}
        value={typing ? PICK_OTHER : value}
        ariaLabel={field.label}
        invalid={invalid}
        clearable
        allowOther
        otherText={typing ? value : ''}
        otherPlaceholder="اكتب الموديل"
        onOtherText={(t) => onChange(field.key, t)}
        onChange={(v) => {
          if (v === PICK_OTHER) { setForceOther(true); onChange(field.key, ''); return; }
          setForceOther(false);
          onChange(field.key, v);
          const patch = v ? catalogPatch(kind, v, fields) : {};
          if (Object.keys(patch).length) onPatch?.(patch);
        }}
      />
      {summary ? <span className={styles.help}>{summary}</span> : null}
    </>
  );
}

/**
 * One schema field -> its control. value/onChange use the spec_data shapes (see specModel.js):
 * multiselect = array, select = string, number, range {min,max}, boolean. `onOther(key, text)` writes `<key>_other`;
 * `onAddOption(field, label)` persists a custom option and resolves {value,label}.
 */
export default function SpecFieldRenderer({ field: rawField, specs = {}, onChange, onOther, onAddOption, onPatch, fields = [], lastValue, error, productType }) {
  // idempotent: callers that skip the data layer (tests, previews) still get a typed field
  const field = normalizeField(rawField, productType);
  const id = fieldDomId(`spec_data.${field.key}`);
  const value = specs[field.key];
  const invalid = Boolean(error);
  const hint = normalizerHint(field);
  const noteId = `note-${id}`;
  const otherErr = error && String(error).startsWith('اكتب');
  const note = error || hint || field.help;
  const base = selectableOptions(field, value);
  // the value used last time for this category comes first: one tap repeats it
  const first = lastValue !== undefined && lastValue !== '' ? base.find((o) => String(o.value) === String(lastValue)) : null;
  const opts = first ? [first, ...base.filter((o) => o !== first)] : base;
  const catalogKind = CATALOG_KEYS[field.key] && field.type === 'text' ? CATALOG_KEYS[field.key] : null;
  const other = selectsOther(field, value);
  const set = (v) => onChange(field.key, v);
  // custom value: applied locally at once (customOptions.js); the page decides about the optional shared save
  const applyCustom = (label) => {
    const r = onAddOption(field, label);
    if (!r || r.value === null || r.value === undefined) return r;
    const patch = patchFor(field, r, value);
    Object.entries(patch).forEach(([k, v]) => (k === field.key ? onChange(k, v) : onOther?.(field.key, v)));
    return r;
  };
  const addOption = onAddOption ? applyCustom : null;
  const remembered = addOption ? customChips(productType, field) : [];
  const rememberedChips = remembered.length ? (
    <span className={styles.addRow} data-testid={`custom-chips-${field.key}`}>
      {remembered.map((l) => (
        <button key={l} type="button" dir="auto" className={styles.customChip} onClick={() => applyCustom(l)}>{l}</button>
      ))}
    </span>
  ) : null;
  const optionsWithOther = field.allow_other ? [...opts, { value: OTHER, label: 'أخرى' }] : opts;

  let control;
  if (catalogKind) {
    control = <CatalogModelField field={field} kind={catalogKind} specs={specs} id={id} invalid={invalid} onChange={onChange} onPatch={onPatch} fields={fields} />;
  } else if ((field.type === 'select' || field.type === 'multiselect') && !opts.length && !field.allow_other) {
    // a choice field without options is a schema problem: say so, never fall back to a text input
    control = <span id={id} className={styles.help} role="status">لا توجد خيارات لهذا الحقل بعد. أضفها من إدارة المواصفات.</span>;
  } else switch (field.type) {
    case 'multiselect':
      control = (
        <>
          <ChipMultiSelect id={id} options={optionsWithOther} value={value} onChange={set} ariaLabel={field.label} invalid={invalid}>
            {addOption ? <InlineAddOption onAdd={addOption} label="خيار آخر" /> : null}
          </ChipMultiSelect>
          {rememberedChips}
        </>
      );
      break;
    case 'select':
      control = (
        <>
          <Picker
            id={id}
            options={opts}
            value={value ?? ''}
            onChange={(v) => set(v)}
            ariaLabel={field.label}
            invalid={invalid}
            clearable
            allowOther={Boolean(field.allow_other)}
            otherId={fieldDomId(`spec_data.${field.key}${OTHER_SUFFIX}`)}
            otherInvalid={Boolean(otherErr)}
            otherText={specs[field.key + OTHER_SUFFIX] ?? ''}
            onOtherText={(t) => onOther?.(field.key, t)}
          />
          {rememberedChips}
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

  return (
    <div id={`field-${id}`} className={`${styles.field} ${invalid ? styles.invalid : ''}`} data-field={`spec_data.${field.key}`}>
      <label htmlFor={id} className={styles.label}>
        {field.label}
        {field.required ? <span className={styles.req} aria-hidden="true">*</span> : null}
      </label>
      {control}
      {other && field.type !== 'select' ? (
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
