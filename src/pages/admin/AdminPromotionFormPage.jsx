import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { adminApi } from '../../api/admin';
import MediaField from '../../features/media/MediaField';
import { t } from '../../utils/strings';
import { useToast } from '../../context/ToastContext';
import Page from '../../components/common/Page';
import { Skeleton } from '../../components/common/Skeleton';
import PromoPreview from './promotions/PromoPreview';
import ActionPicker from './promotions/ActionPicker';
import EndPicker from './promotions/EndPicker';
import {
  ACTIONS, EMPTY_PROMO, hiddenReasonText, visibilityLabel, LAYOUTS, LIMITS, PLACEMENTS, PLATFORMS, THEMES,
  TYPO_NOTE, fixAlan, fixPromoTypos, imageWarnings, isoToLocalInput, mapApiErrors, newPromoForm, payloadFrom, previewPromoFrom, validatePromo,
} from './promotions/promoLogic';
import styles from './AdminPromotions.module.css';
import { focusFirstFieldMessage } from '../../utils/formValidation';
import OptionPicker from '../../components/admin/Picker';

function Field({ label, error, note, count, max, required, children }) {
  let extra = null;
  if (error) {
    extra = <span className={styles.error} role="alert">{error}</span>;
  } else if (note) {
    extra = <span className={styles.note}>{note}</span>;
  }
  return (
    <div className={styles.field}>
      <span className={styles.labelRow}>
        <span className={styles.label}>
          {label}
          {required ? <span className={styles.req} aria-hidden="true"> *</span> : null}
        </span>
        {max ? <span className={`${styles.count} ${count > max ? styles.countOver : ''}`}>{count}/{max}</span> : null}
      </span>
      {children}
      {extra}
    </div>
  );
}

const SWATCH = { ink: 'dark', navy: 'navy', sun: 'gold', paper: 'light' };

function Picker({ value, options, onChange, label, swatches = false }) {
  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`${styles.pick} ${value === o.value ? styles.pickOn : ''}`} onClick={() => onChange(o.value)}>
          {swatches ? <span className={styles.swatch} style={{ background: `var(--promo-${SWATCH[o.value]}-bg)` }} aria-hidden="true" /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

const PLATFORM_WARN = { app: 'promo.platform.app.warn', web: 'promo.platform.web.warn' };

export default function AdminPromotionFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { success, error: toastError, apiError } = useToast();
  const [form, setForm] = useState(() => newPromoForm());
  const [mediaAsset, setMediaAsset] = useState(null); // library image {id,url}
  const [imageTouched, setImageTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return undefined;
    let ok = true;
    adminApi.getPromotion(id).then((res) => {
      if (!ok) return;
      const p = res.data;
      setForm({
        ...EMPTY_PROMO, ...p,
        subtitle: p.subtitle || '', badge_text: p.badge_text || '', cta_label: p.cta_label || '', action_value: p.action_value || '',
        image_alt: p.image_alt || '', starts_at: isoToLocalInput(p.starts_at), ends_at: isoToLocalInput(p.ends_at),
      });
      setMediaAsset(p.image_url ? { id: p.media_id || null, url: p.image_url, alt_ar: p.image_alt || '' } : null);
    }).catch(() => toastError('تعذر تحميل العرض')).finally(() => ok && setLoading(false));
    return () => { ok = false; };
  }, [id, isEdit, toastError]);

  const [typoFixed, setTypoFixed] = useState({});
  const fixField = (k) => {
    const v = fixAlan(form[k]);
    if (v === form[k]) return;
    setForm((f) => ({ ...f, [k]: v }));
    setTypoFixed((t) => ({ ...t, [k]: true }));
  };
  const note = (k) => (typoFixed[k] ? TYPO_NOTE : undefined);

  const set = (k, v) => {
    setTypoFixed((t) => (t[k] ? { ...t, [k]: false } : t));
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };

  const previewPromo = useMemo(() => previewPromoFrom(form, mediaAsset), [form, mediaAsset]);
  const barRef = useRef(null);
  // Publish the action bar height so the page can clear it (--admin-content-bottom reads --savebar-h).
  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const apply = () => document.documentElement.style.setProperty('--savebar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--savebar-h'); };
  }, [loading]);

  const save = async () => {
    const fx = fixPromoTypos(form);
    if (fx.fixed.length) {
      setForm(fx.form);
      setTypoFixed((t) => ({ ...t, ...Object.fromEntries(fx.fixed.map((k) => [k, true])) }));
    }
    const errs = validatePromo(form, { hasImage: Boolean(mediaAsset?.url) });
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      toastError('تحقق من الحقول المظللة بالأحمر');
      window.setTimeout(() => focusFirstFieldMessage(), 60);
      return;
    }
    setSaving(true);
    try {
      // The image comes from the library and is sent as media_id; no file or path is typed or uploaded here.
      const payload = payloadFrom(form);
      if (imageTouched) payload.media_id = mediaAsset?.id ?? null;
      if (isEdit) {
        await adminApi.updatePromotion(id, payload);
      } else {
        await adminApi.createPromotion(payload);
      }
      success('حُفظ العرض');
      navigate('/admin/promotions');
    } catch (err) {
      const mapped = mapApiErrors(err);
      if (Object.keys(mapped).length) {
        setErrors(mapped);
        toastError('تحقق من الحقول المظللة بالأحمر');
        window.setTimeout(() => focusFirstFieldMessage(), 60);
      } else {
        apiError(err, 'تعذر حفظ العرض');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Page className={styles.page}><Skeleton height="320px" /></Page>;

  const inv = (k) => (errors[k] ? styles.invalid : '');
  const needsImage = form.layout === 'image' || form.layout === 'split';
  const warnings = needsImage ? imageWarnings(mediaAsset) : [];
  return (
    <Page className={`${styles.page} ${styles.formPage}`}>
      <header className={styles.header}>
        <div className={styles.headText}>
          <h1 className={styles.title}>{isEdit ? 'تعديل العرض' : 'عرض جديد'}</h1>
          <p className={styles.sub}>الحقول المعلّمة بـ * مطلوبة. المعاينة تتحدث مباشرة أثناء الكتابة.</p>
        </div>
        <Link to="/admin/promotions" className={`${styles.btn} ${styles.btnBack}`}>رجوع</Link>
      </header>

      <PromoPreview promo={previewPromo} placement={form.placement} />

      <div className={styles.stack}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>المحتوى</h2>
          <Field label="العنوان" required error={errors.title} note={note('title')} count={form.title.length} max={LIMITS.title}>
            <input className={`${styles.input} ${inv('title')}`} value={form.title} onChange={(e) => set('title', e.target.value)} onBlur={() => fixField('title')} placeholder="مثال: لابتوب يناسب شغلك ودراستك" aria-invalid={Boolean(errors.title) || undefined} />
          </Field>
          <Field label="الوصف (اختياري)" error={errors.subtitle} note={note('subtitle')} count={form.subtitle.length} max={LIMITS.subtitle}>
            <input className={`${styles.input} ${inv('subtitle')}`} value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} onBlur={() => fixField('subtitle')} />
          </Field>
          <div className={styles.row2}>
            <Field label="الشارة (اختياري)" error={errors.badge_text} count={form.badge_text.length} max={LIMITS.badge_text}>
              <input className={`${styles.input} ${inv('badge_text')}`} value={form.badge_text} onChange={(e) => set('badge_text', e.target.value)} placeholder="مثال: عرض محدود" />
            </Field>
            <Field label="نص الزر" required={form.action_type !== 'none'} error={errors.cta_label} note={note('cta_label')} count={form.cta_label.length} max={LIMITS.cta_label}>
              <input className={`${styles.input} ${inv('cta_label')}`} value={form.cta_label} onChange={(e) => set('cta_label', e.target.value)} onBlur={() => fixField('cta_label')} placeholder="مثال: تصفّح الآن" />
            </Field>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>الشكل</h2>
          <Field label="مكان الظهور" required error={errors.placement}>
            <OptionPicker ariaLabel="مكان الظهور" invalid={Boolean(errors.placement)} value={form.placement} onChange={(v) => set('placement', v)} options={PLACEMENTS.map((p) => ({ value: p.value, label: p.label }))} />
          </Field>
          <Field label="القالب"><Picker value={form.layout} options={LAYOUTS} onChange={(v) => set('layout', v)} label="قالب العرض" /></Field>
          <Field label="اللون"><Picker value={form.theme} options={THEMES} onChange={(v) => set('theme', v)} label="لون العرض" swatches /></Field>
          {needsImage ? (
            <>
              <MediaField
                label="الصورة"
                usage="promo"
                optional={false}
                value={mediaAsset}
                error={errors.image}
                hint="اختر صورة من المكتبة. المقاس المناسب 2:1 (1200×600 على الأقل) وأقل من 600 كيلوبايت."
                onChange={(asset) => { setImageTouched(true); setMediaAsset(asset); setErrors((x) => ({ ...x, image: undefined })); }}
              />
              {warnings.map((w) => <p key={w} className={styles.warn} role="status">{w}</p>)}
              <Field label="وصف الصورة (لقارئات الشاشة)">
                <input className={styles.input} value={form.image_alt} onChange={(e) => set('image_alt', e.target.value)} />
              </Field>
            </>
          ) : null}
          <label className={styles.checkRow}>
            <input type="checkbox" checked={Boolean(form.show_countdown)} onChange={(e) => set('show_countdown', e.target.checked)} />
            <span>عرض عدّاد تنازلي حتى تاريخ الانتهاء</span>
          </label>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>الإجراء</h2>
          <Field label="عند الضغط"><Picker value={form.action_type} options={ACTIONS} onChange={(v) => { set('action_type', v); set('action_value', ''); }} label="إجراء الضغط" /></Field>
          {form.action_type !== 'none' ? (
            <ActionPicker key={form.action_type} type={form.action_type} value={form.action_value} onChange={(v) => set('action_value', v)} error={errors.action_value} invalidClass={styles.invalid} />
          ) : null}
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>الجدولة</h2>
          <div className={styles.row2}>
            <Field label="المنصة"><Picker value={form.platform} options={PLATFORMS} onChange={(v) => set('platform', v)} label="المنصة" /></Field>
            <Field label="الأولوية (الأعلى يظهر أولاً)">
              <input className={styles.input} type="number" inputMode="numeric" value={form.priority} onChange={(e) => set('priority', e.target.value)} dir="ltr" />
            </Field>
          </div>
          {PLATFORM_WARN[form.platform] ? <p className={styles.warn} role="status">{t(PLATFORM_WARN[form.platform])}</p> : null}
          {visibilityLabel(form) ? <span className={`${styles.chip} ${styles.chipScheduled}`} data-testid="promo-visibility-chip">{visibilityLabel(form)}</span> : null}
          {hiddenReasonText(form) ? <p className={styles.warn} role="status" data-testid="promo-visibility-note">{hiddenReasonText(form)}</p> : null}
          <EndPicker
            start={form.starts_at} end={form.ends_at}
            onStart={(v) => set('starts_at', v)} onEnd={(v) => set('ends_at', v)}
            startError={errors.starts_at} endError={errors.ends_at}
          />
          <label className={styles.checkRow}>
            <input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => set('is_active', e.target.checked)} />
            <span>العرض مفعّل</span>
          </label>
        </section>
      </div>

      <div ref={barRef} className={styles.bar} data-action-bar role="region" aria-label="حفظ العرض">
        <Link to="/admin/promotions" className={`${styles.barBtn} ${styles.barGhost}`}>إلغاء</Link>
        <button type="button" className={`${styles.barBtn} ${styles.barPrimary}`} onClick={save} disabled={saving}>
          {saving ? 'جاري الحفظ...' : 'حفظ العرض'}
        </button>
      </div>
    </Page>
  );
}
