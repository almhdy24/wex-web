import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { uiErrorText } from '../../utils/uiError';
import { useToast } from '../../context/ToastContext';
import Page from '../../components/common/Page';
import Button from '../../components/common/Button';
import SegmentedControl from '../../components/admin/SegmentedControl';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import FieldRow from './specManager/FieldRow';
import FieldEditor from './specManager/FieldEditor';
import SpecPreview from './specManager/SpecPreview';
import { fieldsOfScope, moveId, newFieldPayload, updateFieldPayload } from './specManager/specManagerLogic';
import styles from './specManager/SpecManager.module.css';

const CATS = [['laptops', 'حواسيب'], ['phones', 'هواتف'], ['accessories', 'ملحقات']];
const SCHEMA_TYPE = { laptops: 'laptop', phones: 'phone' };

/** الإعدادات > المواصفات: product types, fields, options and a live preview of the generated form. */
export default function AdminSpecSchemaPage() {
  const { success, apiError } = useToast();
  const [categories, setCategories] = useState([]);
  const [slug, setSlug] = useState('laptops');
  const [types, setTypes] = useState([]);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState('common');
  const [editor, setEditor] = useState(null);
  const [del, setDel] = useState(null);
  const [newType, setNewType] = useState(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const category = categories.find((c) => c.slug === slug);
  const catTypes = useMemo(() => types.filter((t) => category && Number(t.category_id) === Number(category.id)), [types, category]);
  const type = catTypes.find((t) => String(t.id) === scope) || null;
  const list = fieldsOfScope(rows, type?.id || null);
  const scopeKey = type ? type.key : SCHEMA_TYPE[slug] || 'accessory';
  const fail = useCallback((e, msg = 'تعذر تنفيذ العملية، أعد المحاولة') => apiError(e, msg), [apiError]);

  const reload = useCallback(async () => {
    if (!category) return;
    try {
      const [t, f] = await Promise.all([adminApi.getProductTypes(), adminApi.getSpecFields({ category_id: category.id })]);
      setTypes(t.data || []);
      setRows(f.data || []);
      setLoadError(null);
      setVersion((v) => v + 1);
    } catch (e) { setLoadError(uiErrorText(e, 'تعذر تحميل المواصفات')); } finally { setLoading(false); }
  }, [category]);

  const loadCategories = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    adminApi.getCategories().then((r) => setCategories(r.data || [])).catch((e) => { setLoadError(uiErrorText(e, 'تعذر تحميل الفئات')); setLoading(false); });
  }, []);
  useEffect(() => { loadCategories(); }, [loadCategories]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { setScope('common'); }, [slug]);

  const run = (p, msg) => p.then(() => { if (msg) success(msg); return reload(); }).catch(fail);
  const onMove = (id, dir) => { const ids = moveId(list.map((f) => f.id), id, dir); if (ids) run(adminApi.reorderSpecFields(ids)); };
  const onHide = (f) => run(adminApi.hideSpecField(f.id, Boolean(Number(f.is_active))), Number(f.is_active) ? 'تم إخفاء الحقل' : 'تم إظهار الحقل');
  const onSave = async (d, isNew) => {
    if (isNew) await adminApi.createSpecField(newFieldPayload(d, category.id, type?.id));
    else await adminApi.updateSpecField(editor.id, updateFieldPayload(d));
    success(isNew ? 'تمت إضافة الحقل' : 'تم حفظ الحقل');
    setEditor(null);
    reload();
  };
  const addType = async () => {
    const label = newType.trim();
    if (!label) return;
    try {
      const res = await adminApi.createProductType({ category_id: category.id, key: `type_${Date.now().toString(36)}`, label_ar: label });
      success('تمت إضافة النوع');
      setNewType(null);
      await reload();
      setScope(String(res.data?.id));
    } catch (e) { fail(e, 'تعذرت إضافة النوع'); }
  };
  const scopeOptions = [{ value: 'common', label: 'حقول مشتركة' }, ...catTypes.map((t) => ({ value: String(t.id), label: Number(t.is_active) ? t.label_ar : `${t.label_ar} (مخفي)` }))];

  return (
    <Page className={styles.page}>
      <header><h1 className={styles.h1}>المواصفات</h1><p className={styles.sub}>أنواع المنتجات وحقولها وخياراتها، وتنعكس مباشرة على نموذج إضافة الجهاز.</p></header>
      <SegmentedControl options={CATS.map(([value, label]) => ({ value, label }))} value={slug} onChange={setSlug} ariaLabel="الفئة" />
      {slug === 'accessories' ? (
        <div className={styles.typeBar}>
          <SegmentedControl options={scopeOptions} value={scope} onChange={setScope} ariaLabel="نوع المنتج" />
          {newType === null ? <button type="button" className={styles.btnLine} onClick={() => setNewType('')}><Plus size={16} aria-hidden="true" /> نوع جديد</button> : (
            <div className={styles.addRow}>
              <input autoFocus className={styles.input} value={newType} maxLength={80} placeholder="اسم النوع" aria-label="اسم النوع" onChange={(e) => setNewType(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addType()} />
              <button type="button" className={styles.btnLine} onClick={addType} disabled={!newType.trim()}>أضف</button>
              <button type="button" className={styles.btnLine} onClick={() => setNewType(null)}>إلغاء</button>
            </div>
          )}
          {type ? <button type="button" className={styles.btnLine} onClick={() => run(adminApi.hideProductType(type.id, Boolean(Number(type.is_active))), Number(type.is_active) ? 'تم إخفاء النوع' : 'تم إظهار النوع')}>{Number(type.is_active) ? 'إخفاء النوع' : 'إظهار النوع'}</button> : null}
        </div>
      ) : null}
      <div className={styles.layout}>
        <section className={styles.panel} aria-label="الحقول">
          <div className={styles.panelHead}>
            <h2 className={styles.h2}>الحقول ({list.length})</h2>
            <Button size="sm" icon={Plus} onClick={() => setEditor({})}>إضافة حقل</Button>
          </div>
          {loadError ? <p className={styles.err} role="alert">{loadError} <button type="button" className={styles.btnLine} onClick={() => (category ? reload() : loadCategories())}>أعد المحاولة</button></p> : loading ? <p className={styles.help}>جارٍ التحميل...</p> : list.length === 0 ? <p className={styles.help}>لا توجد حقول في هذا القسم. أضف أول حقل.</p> : (
            <ul className={styles.list}>
              {list.map((f, i) => <FieldRow key={f.id} f={f} first={i === 0} last={i === list.length - 1} onMove={onMove} onHide={onHide} onEdit={setEditor} onDelete={setDel} />)}
            </ul>
          )}
        </section>
        <section className={styles.panel} aria-label="معاينة النموذج">
          <h2 className={styles.h2}>معاينة النموذج المولّد</h2>
          <SpecPreview scopeKey={scopeKey} version={version} />
        </section>
      </div>
      {editor ? <FieldEditor field={editor.id ? editor : null} onClose={() => { setEditor(null); reload(); }} onSave={onSave} onToast={fail} /> : null}
      <ConfirmDialog
        isOpen={Boolean(del)}
        title="حذف الحقل"
        description={del ? `سيُحذف الحقل «${del.label_ar}» مع خياراته. القيم المحفوظة في الأجهزة قد لا تظهر بعد الحذف. يمكنك إخفاءه بدلاً من ذلك.` : ''}
        confirmLabel="حذف"
        onConfirm={() => { const f = del; setDel(null); run(adminApi.deleteSpecField(f.id), 'تم حذف الحقل'); }}
        onClose={() => setDel(null)}
      />
    </Page>
  );
}
