import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { copyText } from '../../utils/apiToast';
import Page from '../../components/common/Page';
import { Skeleton } from '../../components/common/Skeleton';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { resolveCustom, rememberCustom, queueSharedSave, flushQueue } from './productForm/customOptions';
import { useCapabilities, canSaveSharedOption, missingFeatures, mismatchLine, FORM_FEATURES } from '../../admin/capabilities';
import AdminErrorNote from '../../admin/AdminErrorNote';
import { describeApiError } from '../../api/errorMapper';
import SectionNav from '../../components/admin/SectionNav';
import FormSection from './productForm/FormSection';
import TypeSection from './productForm/TypeSection';
import BasicsSection from './productForm/BasicsSection';
import PhotosSection from './productForm/PhotosSection';
import SpecsSection from './productForm/SpecsSection';
import ExtrasSection from './productForm/ExtrasSection';
import PreviewCard from './productForm/PreviewCard';
import SaveBar from './productForm/SaveBar';
import LeaveGuard from './productForm/LeaveGuard';
import useProductData, { useTypeSchema, useSimilarNames } from './productForm/useProductData';
import useImageList from './productForm/useImageList';
import useKeyboardOpen from './productForm/useKeyboardOpen';
import useLocalDraft, { clearDraftKey, publicSnapshot } from './productForm/useLocalDraft';
import useProductSave from './productForm/useProductSave';
import { EMPTY_FORM, TYPE_SLUG, SECTION_IDS, SECTION_LABELS, productToForm, sectionsWithErrors, sectionOfField, missingForPublish } from './productForm/payload';
import { rememberDefaults, loadDefaults, applyDefaults } from './productForm/defaultsMemory';
import { buildProductName, nameSpecParts, typoWarning, duplicateWarning } from './productForm/formLogic';
import { isEmptyValue, isFieldVisible, carrySpecs, unknownSpecKeys, OTHER_SUFFIX } from './productForm/specModel';
import { liveItems } from './productForm/imageState';
import { fieldDomId } from './productForm/SpecFieldRenderer';
import { focusInvalidField } from '../../utils/formValidation';
import { validateProduct } from './productForm/payload';
import styles from './productForm/ProductForm.module.css';

const SECTION_SUB = {
  type: 'اختر الفئة ثم النوع', basics: 'الاسم والسعر والكمية', photos: 'الغلاف أولاً ثم بقية الصور',
  specs: 'الحقول حسب نوع المنتج', extras: 'المرفقات والملاحظات والظهور',
};

export default function AdminProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const copyId = params.get('copy');
  const presetType = params.get('type');
  const { user } = useAuth() || {};
  const isAdmin = user?.role === 'admin';
  const { apiError, info } = useToast();

  const data = useProductData();
  // Stored final customer price of the loaded product (shown while its AED price is unchanged).
  const [serverFinal, setServerFinal] = useState(null);
  const imgs = useImageList();
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, type: ['laptop', 'phone', 'accessory'].includes(presetType) ? presetType : '' }));
  const [pid, setPid] = useState(id || null);
  const [loading, setLoading] = useState(Boolean(id || copyId));
  const [dirty, setDirty] = useState(false);
  const [nameTouched, setNameTouched] = useState(Boolean(id || copyId));
  const [quick, setQuick] = useState(false);
  const [active, setActive] = useState('type');
  const [loadError, setLoadError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  // fields of a copied product that must be confirmed (changed or looked at) before it is published
  const [confirm, setConfirm] = useState(() => new Set());
  const [defaultsTick, setDefaultsTick] = useState(0);
  const appliedDefaults = useRef('');
  const [confirmHide, setConfirmHide] = useState(false);
  const [pendingChange, setPendingChange] = useState(null);
  const [savedSnap, setSavedSnap] = useState(null); // form as last stored by autosave: equal again means clean
  const createdRef = useRef(null);
  const serverStatus = useRef(null);
  const editing = Boolean(pid);
  const kbd = useKeyboardOpen();

  const { fields, typeDefs } = useTypeSchema(data.schemas, form.type, form.subcategory);
  const privateKeys = useMemo(() => new Set(fields.filter((f) => f.is_private).map((f) => f.key)), [fields]);
  const categoryId = data.categories.find((c) => c.slug === TYPE_SLUG[form.type])?.id || null;

  // ---- load (edit / duplicate)
  useEffect(() => {
    const src = id || copyId;
    if (!src) return undefined;
    // just created in this session (draft autosave / first save): keep local state, incl. failed queued uploads
    if (id && String(id) === String(createdRef.current)) { setLoading(false); return undefined; }
    let live = true;
    setLoading(true);
    setLoadError(null);
    adminApi.getProduct(src).then((res) => {
      if (!live) return;
      const p = res.data || {};
      setForm(productToForm(p, { duplicate: !id }));
      setServerFinal(id && Number(p.final_price_sdg) > 0 ? { aed: Number(p.price_aed), final: Number(p.final_price_sdg) } : null);
      if (id) { serverStatus.current = productToForm(p).status; imgs.load(p.images || []); }
      if (!id) setConfirm(new Set(['name', 'sku', 'serial_number', 'stock_quantity', 'images']));
      setDirty(false); // copies only count as edited after the first change (no autosave of an untouched copy)
    }).catch((e) => { if (live) setLoadError(describeApiError(e, 'تعذر تحميل بيانات الجهاز')); }).finally(() => live && setLoading(false));
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, copyId, reloadTick]);

  const snapshot = useMemo(() => ({ form: publicSnapshot(form, privateKeys), nameTouched }), [form, nameTouched, privateKeys]);
  const draft = useLocalDraft(id, snapshot, dirty && !loading);
  useEffect(() => { if (pid && !id) clearDraftKey(null); }, [pid, id]);
  const clearDraft = draft.clear;
  const markClean = useCallback(() => { setDirty(false); clearDraft(); }, [clearDraft]);
  // Navigate once the save and leave guard have committed. A delayed redirect
  // could otherwise override the "add another" action from the success toast.
  const [savedDestination, onDone] = useState(null);
  useEffect(() => {
    if (!savedDestination) return;
    const { id: savedId, stay } = savedDestination;
    onDone(null);
    if (!stay) {
      navigate('/admin/products');
    } else if (!id && savedId) {
      createdRef.current = savedId;
      navigate(`/admin/products/${savedId}/edit`, { replace: true });
    }
  }, [savedDestination, id, navigate]);

  const focusError = useCallback((key) => {
    if (!key) return;
    window.setTimeout(() => {
      const dom = fieldDomId(key);
      const el = document.getElementById(`field-${dom}`) || document.getElementById(dom) || document.getElementById(`sec-${sectionOfField(key, privateKeys)}`);
      if (!el) return;
      el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      const target = el.matches?.('input,select,textarea,button') ? el : el.querySelector?.('input,select,textarea,button');
      target?.focus?.({ preventScroll: true });
    }, 60);
  }, [privateKeys]);

  const isDirty = (dirty && JSON.stringify(form) !== savedSnap) || imgs.dirty;
  const S = useProductSave({
    form, fields, categoryId, privateKeys, pid, setPid, serverStatus, imgs, dirty: isDirty, markClean, onDone,
    onFirstError: focusError, schemaReload: data.reloadSchema,
    onSaved: () => { rememberDefaults(form, fields); setDefaultsTick((n) => n + 1); },
    addAnother: (savedId) => navigate(`/admin/products/new?copy=${savedId}`),
    onAutosaved: (f) => setSavedSnap(JSON.stringify(f)),
    onStatus: (st) => setForm((f) => (f.status === st ? f : { ...f, status: st })),
  });
  const { errors, setErrors } = S;

  // ---- field handlers
  const clearErr = (...keys) => setErrors((p) => (keys.some((k) => p[k]) ? Object.fromEntries(Object.entries(p).filter(([k]) => !keys.includes(k))) : p));
  const set = (name, value) => { setDirty(true); setForm((f) => ({ ...f, [name]: value })); clearErr(name); setConfirm((c) => (c.has(name) ? new Set([...c].filter((x) => x !== name)) : c)); };
  const setSpec = (key, value) => { setDirty(true); setForm((f) => ({ ...f, specs: { ...f.specs, [key]: typeof value === 'function' ? value(f.specs[key]) : value } })); clearErr(`spec_data.${key}`, `spec_data.${key}${OTHER_SUFFIX}`); };
  const setOther = (key, text) => setSpec(`${key}${OTHER_SUFFIX}`, text);
  const setSpecs = (more) => { setDirty(true); setForm((f) => ({ ...f, specs: { ...f.specs, ...more } })); };
  // Changing type keeps the spec values the new schema also has; asks first when some would be lost.
  const applyChange = ({ type, subcategory }, specs) => { setDirty(true); setForm((f) => ({ ...f, type, subcategory, specs })); clearErr('type', 'subcategory'); };
  const changeType = (next) => {
    const nf = next.type === 'accessory' && next.subcategory
      ? data.schemas.accessory?.types?.find((t) => t.key === next.subcategory)?.fields || []
      : data.schemas[next.type]?.fields || [];
    const { kept, dropped } = carrySpecs(form.specs, nf, fields);
    if (dropped.length) setPendingChange({ next, kept, dropped });
    else applyChange(next, kept);
  };
  const onType = (type) => { if (type !== form.type) changeType({ type, subcategory: '' }); };
  const onSubtype = (sub) => { if (sub !== form.subcategory) changeType({ type: form.type, subcategory: sub }); };
  const onNameEdit = (v) => { setNameTouched(true); set('name', v); };

  // a new product starts from the values last used for its category (no dirty flag: an untouched form stays clean)
  const defaults = useMemo(() => loadDefaults(form.type, form.subcategory), [form.type, form.subcategory, defaultsTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = `${form.type}|${form.subcategory}`;
    if (!form.type || id || copyId || loading || !fields.length || appliedDefaults.current === key) return;
    appliedDefaults.current = key;
    const patch = applyDefaults(form.specs, defaults, fields);
    if (!Object.keys(patch).length && !defaults.condition) return;
    setForm((f) => ({ ...f, specs: { ...f.specs, ...patch }, condition: defaults.condition || f.condition, condition_grade: f.condition_grade || defaults.condition_grade || '' }));
  }, [form.type, form.subcategory, fields, defaults, id, copyId, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const brandName = data.brands.find((b) => String(b.id) === String(form.brand_id))?.name || form.brand_text || '';
  useEffect(() => {
    if (nameTouched) return;
    const auto = buildProductName(brandName, form.specs.model, nameSpecParts(fields, form.specs));
    setForm((f) => (f.name === auto ? f : { ...f, name: auto }));
  }, [brandName, form.specs, fields, nameTouched]);

  const similar = useSimilarNames(form.name, nameTouched || editing);
  const nameWarn = useMemo(() => typoWarning(form.name) || duplicateWarning(form.name, similar, editing ? form.name : ''), [form.name, similar, editing]);

  // Custom option: applied to the product locally at once, remembered for this category in this browser, and saved to
  // the shared list in the background only when the server can take it (never blocks, never a red error).
  const caps = useCapabilities();
  const addOption = (field, label) => {
    const r = resolveCustom(field, label);
    rememberCustom(form.type, field.key, r.label);
    if (r.kind !== 'option' && canSaveSharedOption(caps, field)) queueSharedSave(field.id, r.label, { onSaved: () => data.reloadSchema?.() });
    return r;
  };
  useEffect(() => { if (caps?.known && caps.specEngine) flushQueue({ onSaved: () => data.reloadSchema?.() }); }, [caps]); // eslint-disable-line react-hooks/exhaustive-deps
  const capsLine = mismatchLine(missingFeatures(caps, FORM_FEATURES.product));
  const createType = async (label) => {
    const accessories = data.categories.find((c) => c.slug === 'accessories');
    const res = await adminApi.createProductType({ category_id: accessories?.id, key: `type_${Date.now().toString(36)}`, label_ar: label });
    await data.reloadSchema();
    onSubtype(res.data?.key);
  };
  const imageActions = imgs.api;
  const removeImage = (key) => { imageActions.remove(key); info('عُلّمت الصورة للحذف عند الحفظ', undefined, { label: 'تراجع', onClick: () => imageActions.undo(key) }); };
  const photoActions = { ...imageActions, remove: removeImage };

  // ---- nav state
  const errSections = sectionsWithErrors(errors, privateKeys);
  const required = fields.filter((f) => f.required && !f.is_private && isFieldVisible(f, form.specs));
  const specsDone = Boolean(form.type) && required.every((f) => !isEmptyValue(form.specs[f.key]));
  const checks = [form.type && (form.type !== 'accessory' || form.subcategory), form.name.trim().length >= 3, Number(form.price_aed) > 0, liveItems(imgs.images).length > 0, specsDone];
  const progress = (checks.filter(Boolean).length / checks.length) * 100;
  const doneMap = { type: checks[0], basics: checks[1] && checks[2], photos: checks[3], specs: specsDone && Boolean(form.type), extras: false };
  const sectionIds = quick ? SECTION_IDS.filter((s) => s !== 'extras') : SECTION_IDS;
  const navSections = sectionIds.map((s) => ({ id: s, label: SECTION_LABELS[s], state: errSections.has(s) ? 'error' : doneMap[s] ? 'done' : 'idle' }));
  const goTo = (sid) => { setActive(sid); document.getElementById(`sec-${sid}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); };
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.id.replace('sec-', ''));
    }, { rootMargin: '-30% 0px -60% 0px' });
    sectionIds.forEach((s) => { const el = document.getElementById(`sec-${s}`); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [sectionIds.join(','), loading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Page className={styles.page}><Skeleton height="36px" width="260px" /><Skeleton height="400px" borderRadius="var(--radius-lg)" /></Page>;

  if (loadError) {
    return (
      <Page className={styles.page}>
        <h1 className={styles.title}>تعذر تحميل الجهاز</h1>
        <div className={styles.banner} role="alert">
          <AdminErrorNote error={loadError} onCopy={copyText} />
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" onClick={() => setReloadTick((n) => n + 1)}>أعد المحاولة</Button>
            <Button size="sm" variant="ghost" onClick={() => navigate('/admin/products')}>العودة إلى المنتجات</Button>
          </span>
        </div>
      </Page>
    );
  }

  const restore = draft.restorable?.form && !dirty;
  const isPublished = editing && serverStatus.current === 'published';
  const hiddenMode = form.status === 'archived';
  const publishLabel = hiddenMode ? 'حفظ كمخفي' : editing && serverStatus.current === 'published' ? 'حفظ التعديلات' : 'نشر';
  const missing = missingForPublish(form, fields);
  // validate ONE field when the person leaves it (not while typing, not for a draft)
  const onFieldBlur = (e) => {
    const box = e.target?.closest?.('[data-field]');
    if (!box || box.contains(e.relatedTarget)) return;
    const key = box.getAttribute('data-field');
    if (key) S.validateField(key);
    if (key === 'sku') checkSku(form.sku.trim());
  };
  // SKU must be unique: asked of the server on blur, answered on the field itself
  const checkSku = (sku) => {
    if (!sku) return;
    adminApi.getProducts({ q: sku, per_page: 5 }).then((r) => {
      const clash = (r.data || []).find((p) => String(p.sku || '').toLowerCase() === sku.toLowerCase() && String(p.id) !== String(pid));
      if (clash) setErrors((p) => ({ ...p, sku: 'رمز المنتج مستخدم لجهاز آخر، اكتب رمزاً مختلفاً' }));
    }).catch(() => {});
  };
  const publish = () => {
    // a copy must get its own name (and photos) first, so two identical products are never published by mistake
    if (confirm.has('name') || (confirm.has('images') && liveItems(imgs.images).length === 0)) {
      const what = [confirm.has('name') ? 'اسم النسخة' : null, confirm.has('images') && liveItems(imgs.images).length === 0 ? 'صور النسخة' : null].filter(Boolean).join(' و');
      S.setSaveError({ message: `راجع ${what} قبل النشر`, kind: 'validation' });
      focusError(confirm.has('name') ? 'name' : 'images');
      return;
    }
    S.save(hiddenMode ? 'archived' : 'published');
  };
  const sec = (sid, body) => <FormSection id={sid} title={SECTION_LABELS[sid]} subtitle={SECTION_SUB[sid]}>{body}</FormSection>;

  return (
    <Page className={styles.page} data-kbd={kbd ? 'true' : 'false'}>
      <LeaveGuard when={isDirty} message="توجد تغييرات غير محفوظة" />
      <div>
        <Link to="/admin/products" className={styles.back}><ArrowRight size={14} aria-hidden="true" /> العودة إلى المنتجات</Link>
        <h1 className={styles.title}>{editing && form.name ? `تعديل: ${form.name}` : 'إضافة جهاز جديد'}</h1>
      </div>
      {capsLine ? <p className={styles.capsLine} role="status" data-testid="caps-line">{capsLine}</p> : null}
      {data.lookupFailed ? (
        <div className={styles.banner} role="alert">
          <span>تعذر تحميل بعض القوائم (الفئات أو الماركات أو سعر الصرف).</span>
          <Button size="sm" onClick={data.retryLookups}>أعد المحاولة</Button>
        </div>
      ) : null}
      {restore ? (
        <div className={styles.banner}>
          <span>توجد مسودة غير محفوظة على هذا الجهاز{draft.restorable.ts ? ` (${new Date(draft.restorable.ts).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })})` : ''}.</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" onClick={() => { setForm({ ...EMPTY_FORM, ...draft.restorable.form }); setNameTouched(Boolean(draft.restorable.nameTouched)); setDirty(true); draft.dismiss(); }}>استعادة المسودة</Button>
            <Button size="sm" variant="ghost" onClick={draft.clear}>تجاهل</Button>
          </span>
        </div>
      ) : null}
      <div className={styles.layout}>
        <div className={styles.rail}>
          <SectionNav className={styles.navWrap} sections={navSections} activeId={active} onSelect={goTo} progress={progress} />
          <PreviewCard form={form} fields={fields} rate={data.rate} step={data.step} serverFinal={serverFinal} cover={imgs.cover} grades={data.grades} />
        </div>
        <div className={styles.main} onBlur={onFieldBlur}>
          {sec('type', <TypeSection form={form} errors={errors} typeDefs={typeDefs} isAdmin={isAdmin} onType={onType} onSubtype={onSubtype} onCreateType={createType} quick={quick} onQuick={setQuick} />)}
          {sec('basics', <BasicsSection form={form} errors={errors} set={set} setSpec={setSpec} brands={data.brands} onAddBrand={data.addBrand} hasModel={fields.some((f) => f.key === 'model')} nameWarn={nameWarn} onNameEdit={onNameEdit} rate={data.rate} step={data.step} serverFinal={serverFinal} grades={data.grades} quick={quick} confirm={confirm} />)}
          {sec('photos', <PhotosSection published={form.status === 'published' || serverStatus.current === 'published'} images={imgs.images} actions={photoActions} error={errors.images} onWarn={info} onFilesAdded={() => { clearErr('images'); setConfirm((c) => new Set([...c].filter((x) => x !== 'images'))); }} confirm={confirm.has('images') ? 'أضف صور هذا الجهاز قبل النشر' : null} />)}
          {sec('specs', <SpecsSection form={form} fields={fields} errors={errors} setSpec={setSpec} setOther={setOther} setSpecs={setSpecs} onAddOption={addOption} quick={quick} schemaError={data.schemaError} schemaReady={data.schemaReady} unknownKeys={unknownSpecKeys(fields, form.specs)} onRetry={data.reloadSchema} onError={(e) => apiError(e, 'تعذر تحميل الجهاز')} defaults={defaults} />)}
          {quick ? null : sec('extras', <ExtrasSection confirm={confirm} form={form} fields={fields} errors={errors} set={set} setSpec={setSpec} setOther={setOther} onAddOption={addOption} />)}
        </div>
      </div>
      <SaveBar
        dirty={isDirty}
        saving={S.saving}
        savedAt={S.savedAt}
        autosaveNote={S.autosaveNote}
        error={S.saveError}
        onCopyRef={copyText}
        onDismissError={() => S.setSaveError(null)}
        state={!pid ? 'new' : serverStatus.current === 'published' ? 'published' : serverStatus.current === 'archived' ? 'hidden' : 'draft'}
        draftLabel={isPublished ? 'إخفاء عن المتجر…' : 'حفظ كمسودة'}
        onDraft={() => (isPublished ? setConfirmHide(true) : S.save('draft'))}
        missing={S.attempted ? missing : []}
        onMissing={(list) => { const errs = validateProduct(form, fields); setErrors(errs); window.setTimeout(() => focusInvalidField(list[0]?.key) || focusError(list[0]?.key), 60); }}
        onPublish={publish}
        publishLabel={publishLabel}
        errorAction={S.saveError?.kind === 'schema_outdated' ? { label: 'إعادة تحميل المواصفات', onClick: data.reloadSchema } : null}
      />
      <ConfirmDialog
        isOpen={Boolean(pendingChange)}
        title="تغيير النوع"
        description={pendingChange ? `ستُحذف قيم مواصفات لا يدعمها النوع الجديد: ${pendingChange.dropped.slice(0, 6).join('، ')}.` : ''}
        confirmLabel="تغيير النوع"
        variant="warning"
        onConfirm={() => { const c = pendingChange; setPendingChange(null); applyChange(c.next, c.kept); }}
        onClose={() => setPendingChange(null)}
      />
      <ConfirmDialog
        isOpen={confirmHide}
        title="إخفاء الجهاز عن المتجر"
        description="سيتحول الجهاز إلى مسودة ولن يظهر للعملاء حتى تنشره مرة أخرى."
        confirmLabel="إخفاء"
        variant="warning"
        onConfirm={() => { setConfirmHide(false); S.save('draft'); }}
        onClose={() => setConfirmHide(false)}
      />
    </Page>
  );
}
