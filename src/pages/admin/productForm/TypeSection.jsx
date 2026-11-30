import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { filterOptions } from '../../../components/admin/Combobox';
import { uiErrorText } from '../../../utils/uiError';
import FormField from './FormField';
import { CATEGORY_CARDS, typeIcon } from './typeIcons';
import { handleRovingKey } from '../../../components/admin/roving';
import styles from './TypeSection.module.css';

/** Section 1: category cards (CSS grid, fixed card height) then, for accessories, the product-type picker. */
export default function TypeSection({ form, errors, typeDefs, isAdmin, onType, onSubtype, onCreateType, quick, onQuick }) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const shown = useMemo(() => filterOptions(typeDefs.filter((t) => t.active), q), [typeDefs, q]);

  const create = async () => {
    if (!label.trim() || busy) return;
    setBusy(true);
    setErr('');
    try {
      await onCreateType(label.trim());
      setLabel('');
      setAdding(false);
    } catch (e) {
      setErr(uiErrorText(e, 'تعذرت إضافة النوع'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FormField name="type" label="الفئة" required error={errors.type}>
        <div className={`${styles.cards} ${styles.cats}`} id="f-type" role="radiogroup" aria-label="الفئة">
          {CATEGORY_CARDS.map(({ type, label: l, icon: Icon }, i) => (
            <button key={type} type="button" role="radio" aria-checked={form.type === type} tabIndex={form.type === type || (!form.type && i === 0) ? 0 : -1} onKeyDown={(e) => handleRovingKey(e, i, CATEGORY_CARDS.length, (n) => onType(CATEGORY_CARDS[n].type))} className={`${styles.card} ${form.type === type ? styles.on : ''}`} onClick={() => onType(type)}>
              <Icon size={32} strokeWidth={1.5} aria-hidden="true" />
              <span>{l}</span>
            </button>
          ))}
        </div>
      </FormField>

      {form.type === 'accessory' ? (
        <FormField name="subcategory" label="نوع الملحق" required error={errors.subcategory}>
          <div className={styles.searchRow}>
            <Search size={18} aria-hidden="true" className={styles.searchIcon} />
            <input type="search" enterKeyHint="search" autoComplete="off" className={styles.search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن نوع" aria-label="ابحث عن نوع الملحق" />
          </div>
          <div className={`${styles.cards} ${styles.small}`} id="f-subcategory" role="radiogroup" aria-label="نوع الملحق">
            {shown.map((t, i) => {
              const Icon = typeIcon(t);
              return (
                <button key={t.key} type="button" role="radio" aria-checked={form.subcategory === t.key} tabIndex={form.subcategory === t.key || (!form.subcategory && i === 0) ? 0 : -1} onKeyDown={(e) => handleRovingKey(e, i, shown.length, (n) => onSubtype(shown[n].key))} className={`${styles.card} ${form.subcategory === t.key ? styles.on : ''}`} onClick={() => onSubtype(t.key)}>
                  <Icon size={26} strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          {isAdmin && !adding ? (
              <button type="button" className={styles.addType} onClick={() => setAdding(true)}>
                <Plus size={20} aria-hidden="true" />
                <span>نوع جديد</span>
              </button>
            ) : null}
          {shown.length === 0 && q ? <p className={styles.empty}>لا يوجد نوع بهذا الاسم</p> : null}
          {adding ? (
            <div className={styles.addRow}>
              <input autoFocus className={styles.search} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="اسم النوع الجديد" aria-label="اسم النوع الجديد" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), create())} />
              <button type="button" className={styles.primary} disabled={busy || !label.trim()} onClick={create}>{busy ? 'جارٍ الإضافة...' : 'أضف'}</button>
              <button type="button" className={styles.ghost} onClick={() => { setAdding(false); setErr(''); }}>إلغاء</button>
              {err ? <p className={styles.errMsg} role="alert">{err}</p> : null}
            </div>
          ) : null}
          <label className={styles.quick}>
            <input type="checkbox" checked={quick} onChange={(e) => onQuick(e.target.checked)} />
            <span>إضافة مختصرة: الحقول المطلوبة فقط</span>
          </label>
        </FormField>
      ) : null}
    </>
  );
}
