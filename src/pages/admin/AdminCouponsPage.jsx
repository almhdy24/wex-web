import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { useToast } from '../../context/ToastContext';
import { focusFirstFieldMessage } from '../../utils/formValidation';
import Page from '../../components/common/Page';
import ErrorState from '../../components/common/ErrorState';
import { Skeleton } from '../../components/common/Skeleton';
import Sheet from '../../components/common/Sheet';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { formatKhartoum } from './promotions/promoLogic';
import {
  EMPTY_COUPON, validateCoupon, couponPayload, couponToForm, couponStatus, describeValue, normalizeCode,
} from '../../features/coupons/couponLogic';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAppConfig, flagOn } from '../../hooks/useAppConfig';
import styles from '../../features/coupons/coupons.module.css';
import Picker from '../../components/admin/Picker';

const PAGE_SIZE = 20;
const PILL = { نشط: 'pillOn', مجدول: 'pillWarn', منتهي: 'pillOff', متوقف: 'pillOff', مستنفد: 'pillWarn' };
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);

function Field({ id, label, help, error, children }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      {children}
      {help ? <span className={styles.help}>{help}</span> : null}
      {error ? <p className={styles.fieldErr} role="alert">{error}</p> : null}
    </div>
  );
}

/** 'قسائم الخصم': admin-only CRUD over /admin/coupons (page-based list, API has no cursor here). */
function CouponsScreen() {
  const { success, apiError } = useToast();
  const wide = useMediaQuery('(min-width: 768px)', true);
  const [pending, setPending] = useState(null); // coupon id being toggled
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total_pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editing, setEditing] = useState(null); // null | 'new' | coupon
  const [form, setForm] = useState(EMPTY_COUPON);
  const [errors, setErrors] = useState({});
  const [formErr, setFormErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (p = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getCoupons({ page: p, per_page: PAGE_SIZE });
      setItems(res.data || []);
      setMeta(res.meta || { page: p, total_pages: 1, total: (res.data || []).length });
    } catch (e) {
      setError(describeApiError(e, 'تعذر تحميل القسائم. حاول مجدداً.'));
    } finally {
      setLoading(false);
    }
  }, [page]);
  useEffect(() => { load(page); }, [load, page]);

  const openNew = () => { setForm(EMPTY_COUPON); setErrors({}); setFormErr(null); setEditing('new'); };
  const openEdit = (c) => { setForm(couponToForm(c)); setErrors({}); setFormErr(null); setEditing(c); };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const existing = editing && editing !== 'new' ? editing : null;
  const codeLocked = Boolean(existing && existing.used_count > 0);

  const save = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    const v = validateCoupon(form);
    setErrors(v);
    if (Object.keys(v).length) { window.setTimeout(() => focusFirstFieldMessage(), 60); return; }
    savingRef.current = true;
    setSaving(true);
    setFormErr(null);
    try {
      const body = couponPayload(form, existing);
      if (existing) await adminApi.updateCoupon(existing.id, body);
      else await adminApi.createCoupon(body);
      success('حُفظت القسيمة.');
      setEditing(null);
      load(existing ? page : 1);
      if (!existing) setPage(1);
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...fieldErrors(err) }));
      window.setTimeout(() => focusFirstFieldMessage(), 60);
      setFormErr(describeApiError(err, 'تعذر حفظ القسيمة. حاول مجدداً.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const toggleActive = async (c) => {
    if (pending) return;
    setPending(c.id);
    try {
      await adminApi.updateCoupon(c.id, { active: !c.active });
      success(c.active ? 'أُوقفت القسيمة.' : 'فُعّلت القسيمة.');
      load(page);
    } catch (err) {
      apiError(err, 'تعذر تغيير حالة القسيمة.');
    } finally {
      setPending(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteCoupon(toDelete.id);
      success('حُذفت القسيمة.');
      setToDelete(null);
      load(page);
    } catch (err) {
      apiError(err, 'تعذر حذف القسيمة.');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const rowActions = (c) => (
    <div className={styles.rowActions}>
      <button type="button" className={styles.btn} onClick={() => openEdit(c)}>تعديل</button>
      <button type="button" className={styles.btn} disabled={pending === c.id} onClick={() => toggleActive(c)}>{c.active ? 'إيقاف' : 'تفعيل'}</button>
      <button type="button" className={`${styles.btn} ${styles.btnDanger}`} disabled={c.used_count > 0} title={c.used_count > 0 ? 'استُخدمت في طلبات. أوقفها بدل الحذف.' : undefined} onClick={() => setToDelete(c)}>حذف</button>
    </div>
  );

  const limits = (c) => [
    c.min_total ? `حد أدنى ${fmt(c.min_total)} ج.س` : null,
    c.max_uses != null ? `حتى ${fmt(c.max_uses)} استخدام` : null,
    c.per_user_limit != null ? `${fmt(c.per_user_limit)} لكل عميل` : null,
  ].filter(Boolean);
  const windowText = (c) => (c.starts_at || c.ends_at ? `${c.starts_at ? formatKhartoum(c.starts_at) : 'الآن'} إلى ${c.ends_at ? formatKhartoum(c.ends_at) : 'بلا نهاية'}` : 'بلا مدة محددة');

  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>القسائم</h1>
          <p className={styles.sub}>رموز يدخلها العميل عند إتمام الطلب. التواريخ بتوقيت الخرطوم.</p>
        </div>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={openNew}><Plus size={16} aria-hidden="true" /> إضافة قسيمة</button>
      </header>

      {loading && items.length === 0 ? <Skeleton height="120px" /> : null}
      {error ? <ErrorState message={error.message} onRetry={() => load(page)} /> : null}
      {error?.requestId ? <p className={styles.sub}>رقم المرجع: <bdi dir="ltr">{error.requestId}</bdi></p> : null}
      {!loading && !error && items.length === 0 ? <div className={styles.empty}>لا توجد قسائم بعد. أضف أول قسيمة لعملائك.</div> : null}

      {items.length > 0 ? (
        <>
          {wide ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col">الرمز</th><th scope="col">الخصم</th><th scope="col">الشروط</th><th scope="col">المدة</th><th scope="col">الاستخدام</th><th scope="col">الحالة</th><th scope="col">إجراءات</th></tr>
              </thead>
              <tbody>
                {items.map((c) => {
                  const st = couponStatus(c);
                  return (
                    <tr key={c.id}>
                      <td><span className={styles.code}>{c.code}</span></td>
                      <td><span className={styles.num}>{describeValue(c)}</span></td>
                      <td>{limits(c).join('، ') || '-'}</td>
                      <td>{windowText(c)}</td>
                      <td><span className={styles.num}>{fmt(c.used_count)}{c.max_uses != null ? ` / ${fmt(c.max_uses)}` : ''}</span></td>
                      <td><span className={`${styles.pill} ${styles[PILL[st]] || ''}`}>{st}</span></td>
                      <td>{rowActions(c)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          ) : (
          <ul className={styles.cards}>
            {items.map((c) => {
              const st = couponStatus(c);
              return (
                <li key={c.id} className={styles.card}>
                  <div className={styles.cardTop}>
                    <span className={styles.code}>{c.code}</span>
                    <span className={`${styles.pill} ${styles[PILL[st]] || ''}`}>{st}</span>
                  </div>
                  <div className={styles.meta}>
                    <span className={styles.num}>{describeValue(c)}</span>
                    <span>الاستخدام: <bdi className={styles.num}>{fmt(c.used_count)}{c.max_uses != null ? ` / ${fmt(c.max_uses)}` : ''}</bdi></span>
                    {limits(c).map((t) => <span key={t}>{t}</span>)}
                    <span>{windowText(c)}</span>
                  </div>
                  {rowActions(c)}
                </li>
              );
            })}
          </ul>
          )}
          {meta.total_pages > 1 ? (
            <nav className={styles.pager} aria-label="صفحات القسائم">
              <button type="button" className={styles.btn} disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>السابق</button>
              <span aria-live="polite">{page} من {meta.total_pages}</span>
              <button type="button" className={styles.btn} disabled={page >= meta.total_pages || loading} onClick={() => setPage((p) => p + 1)}>التالي</button>
            </nav>
          ) : null}
        </>
      ) : null}

      <Sheet isOpen={Boolean(editing)} onClose={saving ? () => {} : () => setEditing(null)} title={existing ? 'تعديل القسيمة' : 'إضافة قسيمة'}>
        <form className={styles.form} onSubmit={save} noValidate>
          <Field id="cp-code" label="الرمز" error={errors.code} help={codeLocked ? 'لا يمكن تغيير الرمز بعد استخدامه. أوقف القسيمة وأنشئ رمزاً جديداً.' : 'حروف إنجليزية وأرقام وشرطة، من 3 إلى 32 خانة.'}>
            <input id="cp-code" className={`${styles.input} ${errors.code ? styles.bad : ''}`} dir="ltr" value={form.code} onChange={(e) => set('code', normalizeCode(e.target.value))} disabled={codeLocked} aria-invalid={Boolean(errors.code)} autoComplete="off" autoCapitalize="characters" />
          </Field>
          <div className={styles.grid2}>
            <Field id="cp-type" label="نوع الخصم" error={errors.type}>
              <Picker id="cp-type" ariaLabel="نوع الخصم" value={form.type} onChange={(v) => set('type', v)} options={[{ value: 'percent', label: 'نسبة مئوية' }, { value: 'fixed', label: 'مبلغ ثابت (ج.س)' }]} />
            </Field>
            <Field id="cp-value" label={form.type === 'percent' ? 'النسبة (من 1 إلى 90)' : 'المبلغ (ج.س)'} error={errors.value}>
              <input id="cp-value" className={`${styles.input} ${errors.value ? styles.bad : ''}`} inputMode="numeric" dir="ltr" value={form.value} onChange={(e) => set('value', e.target.value)} aria-invalid={Boolean(errors.value)} />
            </Field>
            <Field id="cp-min" label="الحد الأدنى للطلب (ج.س)" help="اتركه فارغاً بلا حد." error={errors.min_total}>
              <input id="cp-min" className={`${styles.input} ${errors.min_total ? styles.bad : ''}`} inputMode="numeric" dir="ltr" value={form.min_total} onChange={(e) => set('min_total', e.target.value)} />
            </Field>
            <Field id="cp-max" label="أقصى عدد استخدامات" help="اتركه فارغاً بلا حد." error={errors.max_uses}>
              <input id="cp-max" className={`${styles.input} ${errors.max_uses ? styles.bad : ''}`} inputMode="numeric" dir="ltr" value={form.max_uses} onChange={(e) => set('max_uses', e.target.value)} />
            </Field>
            <Field id="cp-user" label="حد الاستخدام لكل عميل" help="اتركه فارغاً بلا حد." error={errors.per_user_limit}>
              <input id="cp-user" className={`${styles.input} ${errors.per_user_limit ? styles.bad : ''}`} inputMode="numeric" dir="ltr" value={form.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value)} />
            </Field>
          </div>
          <div className={styles.grid2}>
            <Field id="cp-start" label="يبدأ (بتوقيت الخرطوم)" error={errors.starts_local}>
              <input id="cp-start" type="datetime-local" className={`${styles.input} ${errors.starts_local ? styles.bad : ''}`} value={form.starts_local} onChange={(e) => set('starts_local', e.target.value)} />
            </Field>
            <Field id="cp-end" label="ينتهي (بتوقيت الخرطوم)" error={errors.ends_local || errors.ends_at}>
              <input id="cp-end" type="datetime-local" className={`${styles.input} ${errors.ends_local || errors.ends_at ? styles.bad : ''}`} value={form.ends_local} onChange={(e) => set('ends_local', e.target.value)} />
            </Field>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
            <span>القسيمة مفعّلة</span>
          </label>
          {formErr ? (
            <div className={styles.errPanel} role="alert">
              <span>{formErr.message}</span>
              {formErr.requestId ? <span>رقم المرجع: <bdi dir="ltr">{formErr.requestId}</bdi></span> : null}
            </div>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
            <button type="button" className={styles.btn} onClick={() => setEditing(null)} disabled={saving}>إلغاء</button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="حذف القسيمة"
        message={`ستُحذف القسيمة ${toDelete?.code || ''} نهائياً. لا يمكن التراجع لأن الحذف لا يدعم الاستعادة.`}
        confirmText="حذف"
        variant="danger"
        loading={deleting}
      />
    </Page>
  );
}

/** The coupons feature flag (/app-config feature_flags.coupons) off: the API ignores codes, so the screen says so. */
export default function AdminCouponsPage() {
  const { config, loaded } = useAppConfig();
  if (loaded && !flagOn(config, 'coupons')) {
    return (
      <Page className={styles.page}>
        <header className={styles.head}>
          <div>
            <h1 className={styles.title}>القسائم</h1>
            <p className={styles.sub} role="status">القسائم متوقفة حالياً في المتجر. لا يظهر حقل القسيمة للعميل ولا تُقبل أي رموز.</p>
          </div>
        </header>
      </Page>
    );
  }
  return <CouponsScreen />;
}
