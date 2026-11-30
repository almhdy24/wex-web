import React, { useState } from 'react';
import Chip from '../common/Chip';
import { toggleSpecValue, setSpecRange } from '../../utils/catalogQuery';
import { GROUP_LABELS } from '../../utils/specGroups';
import { Skeleton } from '../common/Skeleton';
import styles from './FacetFilters.module.css';

export const CONDITION_OPTIONS = [
  { value: 'new', label: 'جديد' },
  { value: 'used_imported', label: 'مستعمل مستورد' },
];

const COLLAPSED_COUNT = 8;

/** @param {number|null} n */
const num = (n) => (n === null || n === undefined ? '' : String(n));

function PriceInputs({ state, onChange, idPrefix }) {
  const [draft, setDraft] = useState({ min: num(state.minPrice), max: num(state.maxPrice), from: `${state.minPrice}|${state.maxPrice}` });
  const outer = `${state.minPrice}|${state.maxPrice}`;
  let shown = draft;
  if (draft.from !== outer) {
    // the URL changed (chip removed, clear all): follow it
    shown = { min: num(state.minPrice), max: num(state.maxPrice), from: outer };
    setDraft(shown);
  }
  const commit = () => {
    const toInt = (s) => (s.trim() === '' || !/^\d+$/.test(s.trim()) ? null : Number(s.trim()));
    let min = toInt(shown.min);
    let max = toInt(shown.max);
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    if (min !== state.minPrice || max !== state.maxPrice) onChange({ ...state, minPrice: min, maxPrice: max });
  };
  const onKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
  };
  return (
    <div className={styles.priceRow}>
      <label className={styles.priceField} htmlFor={`${idPrefix}-min`}>
        <span className={styles.priceLabel}>من</span>
        <input id={`${idPrefix}-min`} className={styles.priceInput} inputMode="numeric" dir="ltr" autoComplete="off" value={shown.min} placeholder="0"
          onChange={(e) => setDraft({ ...shown, min: e.target.value })} onBlur={commit} onKeyDown={onKey} />
      </label>
      <label className={styles.priceField} htmlFor={`${idPrefix}-max`}>
        <span className={styles.priceLabel}>إلى</span>
        <input id={`${idPrefix}-max`} className={styles.priceInput} inputMode="numeric" dir="ltr" autoComplete="off" value={shown.max} placeholder="0"
          onChange={(e) => setDraft({ ...shown, max: e.target.value })} onBlur={commit} onKeyDown={onKey} />
      </label>
      <span className={styles.currency}>ج.س</span>
    </div>
  );
}

function OptionChips({ facet, state, onChange }) {
  const [expanded, setExpanded] = useState(false);
  const selected = state.spec[facet.key]?.values || [];
  const options = facet.options || [];
  const shown = expanded ? options : options.slice(0, COLLAPSED_COUNT);
  return (
    <>
      <div className={styles.chips}>
        {shown.map((o) => (
          <Chip key={o.value} size="sm" selected={selected.includes(o.value)} aria-pressed={selected.includes(o.value)}
            onClick={() => onChange(toggleSpecValue(state, facet.key, o.value))}>
            {o.label} <bdi className={styles.count}>({o.count})</bdi>
          </Chip>
        ))}
      </div>
      {options.length > COLLAPSED_COUNT ? (
        <button type="button" className={styles.more} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
          {expanded ? 'عرض أقل' : `عرض المزيد (${options.length - COLLAPSED_COUNT})`}
        </button>
      ) : null}
    </>
  );
}

function RangeChips({ facet, state, onChange }) {
  const cur = state.spec[facet.key];
  const unit = facet.unit ? ` ${facet.unit}` : '';
  return (
    <div className={styles.chips}>
      {(facet.range?.buckets || []).filter((b) => b.count > 0 || (cur && cur.min === b.min && cur.max === b.max)).map((b) => {
        const on = Boolean(cur && cur.min === b.min && cur.max === b.max);
        const label = b.min === b.max ? `${b.min}${unit}` : `${b.min} - ${b.max}${unit}`;
        return (
          <Chip key={`${b.min}-${b.max}`} size="sm" selected={on} aria-pressed={on}
            onClick={() => onChange(on ? setSpecRange(state, facet.key, null, null) : setSpecRange(state, facet.key, b.min, b.max))}>
            <bdi dir="ltr">{label}</bdi> <bdi className={styles.count}>({b.count})</bdi>
          </Chip>
        );
      })}
    </div>
  );
}

/**
 * The filter sections shared by the desktop sidebar (applies immediately) and the mobile sheet (draft).
 * `facets` come from GET /products/facets and carry the counts.
 *
 * @param {object} props
 * @param {import('../../utils/catalogQuery').CatalogState} props.state
 * @param {any[]} props.facets
 * @param {boolean} [props.loading]
 * @param {string[]} props.brands
 * @param {(next: import('../../utils/catalogQuery').CatalogState) => void} props.onChange
 * @param {string} props.idPrefix unique per instance (sidebar and sheet are both in the DOM)
 */
export default function FacetFilters({ state, facets, loading = false, brands, onChange, idPrefix }) {
  return (
    <div className={styles.root}>
      <fieldset className={styles.section}>
        <legend className={styles.title}>التوفر</legend>
        <label className={styles.check}>
          <input type="checkbox" checked={state.inStock} onChange={(e) => onChange({ ...state, inStock: e.target.checked })} />
          <span>المتوفر فقط</span>
        </label>
      </fieldset>

      {brands.length > 0 ? (
        <fieldset className={styles.section}>
          <legend className={styles.title}>الماركة</legend>
          <div className={styles.chips}>
            {brands.map((b) => (
              <Chip key={b} size="sm" selected={state.brand === b} aria-pressed={state.brand === b}
                onClick={() => onChange({ ...state, brand: state.brand === b ? '' : b })}>
                <bdi>{b}</bdi>
              </Chip>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset className={styles.section}>
        <legend className={styles.title}>الحالة</legend>
        <div className={styles.chips}>
          {CONDITION_OPTIONS.map((o) => (
            <Chip key={o.value} size="sm" selected={state.condition === o.value} aria-pressed={state.condition === o.value}
              onClick={() => onChange({ ...state, condition: state.condition === o.value ? '' : o.value })}>
              {o.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.section}>
        <legend className={styles.title}>السعر</legend>
        <PriceInputs state={state} onChange={onChange} idPrefix={`${idPrefix}-price`} />
      </fieldset>

      {loading && facets.length === 0 ? (
        <div className={styles.skeleton} aria-busy="true">
          <Skeleton variant="text" width="40%" />
          <Skeleton variant="text" />
          <Skeleton variant="text" width="70%" />
        </div>
      ) : null}

      {facets.map((f) => (
        <fieldset key={f.key} className={styles.section}>
          <legend className={styles.title}>
            {f.label}
            {f.group && GROUP_LABELS[f.group] && GROUP_LABELS[f.group] !== f.label ? <span className={styles.group}>{GROUP_LABELS[f.group]}</span> : null}
          </legend>
          {f.range ? <RangeChips facet={f} state={state} onChange={onChange} /> : <OptionChips facet={f} state={state} onChange={onChange} />}
        </fieldset>
      ))}
    </div>
  );
}
