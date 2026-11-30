import React, { useEffect, useRef, useState } from 'react';
import { Clock, Archive, ShieldCheck, Copy, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { copyText } from '../../utils/apiToast';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import {
  HOURS_DAYS, parseHours, validateHours, hoursPayload, RETENTION_LIMITS, validateRetention, retentionPayload,
  generateReviewerCode, validateReviewer, reviewerPayload,
  TRUST_LIMITS, TRUST_ICONS, parseTrustPoints, validateTrustPoints, trustPointsPayload,
} from './settingsLogic';
import hc from '../hosting/hosting.module.css';
import styles from './settings.module.css';

function SaveError({ err }) {
  if (!err) return null;
  return (
    <p className={hc.alertBlocked} role="alert">
      {err.message}
      {err.requestId ? <> رقم المرجع: <bdi dir="ltr">{err.requestId}</bdi></> : null}
    </p>
  );
}

/** Undo toast + request: PATCH the new values; undo patches the previous ones. */
function useSavePatch(settings, onSaved, okText) {
  const { actionToast, success, apiError } = useToast();
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const busy = useRef(false);
  const run = async (patch, previous) => {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setErr(null);
    try {
      await adminApi.updateSettings(patch);
      onSaved?.(patch);
      if (previous && actionToast) {
        actionToast(okText, { label: 'تراجع', onClick: async () => { try { await adminApi.updateSettings(previous); onSaved?.(previous); success('تم التراجع.'); } catch (e) { apiError(e, 'تعذر التراجع.'); } } });
      } else {
        success(okText);
      }
      return true;
    } catch (e) {
      setErr({ ...describeApiError(e, 'تعذر الحفظ. حاول مجدداً.'), fields: fieldErrors(e) });
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return { run, saving, err };
}

/** Store hours (store_hours): per day open/close or closed. */
export function StoreHoursCard({ settings, onSaved }) {
  const [rows, setRows] = useState(() => parseHours(settings?.store_hours));
  const [errors, setErrors] = useState({});
  useEffect(() => { setRows(parseHours(settings?.store_hours)); }, [settings?.store_hours]);
  const { run, saving, err } = useSavePatch(settings, onSaved, 'تم حفظ ساعات العمل.');
  const set = (k, patch) => setRows((r) => ({ ...r, [k]: { ...r[k], unset: false, ...patch } }));

  const save = async (e) => {
    e.preventDefault();
    const v = validateHours(rows);
    setErrors(v);
    if (Object.keys(v).length) return;
    await run({ store_hours: hoursPayload(rows) }, { store_hours: settings?.store_hours ?? '' });
  };

  return (
    <form id="settings-hours" className={hc.card} onSubmit={save} noValidate>
      <div className={hc.head}>
        <div className={hc.titleWrap}><Clock size={18} aria-hidden="true" /><h2 className={hc.title}>ساعات العمل</h2></div>
      </div>
      <div className={hc.body}>
        <p className={hc.note}>تظهر في المتجر والتطبيق. الأيام التي لا تحددها لا تُعرض.</p>
        {HOURS_DAYS.map(({ key, label }) => {
          const r = rows[key];
          return (
            <div key={key} className={styles.dayRow}>
              <span className={styles.dayName} id={`day-${key}`}>{label}</span>
              <div className={styles.dayInputs} role="group" aria-labelledby={`day-${key}`}>
                <label className={styles.check}>
                  <input type="checkbox" checked={Boolean(r.closed)} onChange={(e) => set(key, { closed: e.target.checked })} />
                  <span>مغلق</span>
                </label>
                {!r.closed ? (
                  <>
                    <label className={styles.field}>
                      <span className={styles.help}>من</span>
                      <input type="time" className={`${styles.input} ${styles.time} ${errors[key] ? styles.bad : ''}`} value={r.open} onChange={(e) => set(key, { open: e.target.value })} aria-invalid={Boolean(errors[key])} />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.help}>إلى</span>
                      <input type="time" className={`${styles.input} ${styles.time} ${errors[key] ? styles.bad : ''}`} value={r.close} onChange={(e) => set(key, { close: e.target.value })} aria-invalid={Boolean(errors[key])} />
                    </label>
                  </>
                ) : null}
                {errors[key] ? <p className={styles.err} role="alert">{errors[key]}</p> : null}
              </div>
            </div>
          );
        })}
        <SaveError err={err} />
      </div>
      <div className={hc.foot}>
        <button type="submit" className={`${hc.btn} ${hc.btnPrimary}`} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ ساعات العمل'}</button>
      </div>
    </form>
  );
}

/** Data retention: order_retention_days and account_deletion_grace_days. */
export function RetentionCard({ settings, onSaved }) {
  const pick = (s) => ({ order_retention_days: s?.order_retention_days ?? 365, account_deletion_grace_days: s?.account_deletion_grace_days ?? 14 });
  const [vals, setVals] = useState(pick(settings));
  const [errors, setErrors] = useState({});
  useEffect(() => { setVals(pick(settings)); }, [settings?.order_retention_days, settings?.account_deletion_grace_days]); // eslint-disable-line react-hooks/exhaustive-deps
  const { run, saving, err } = useSavePatch(settings, onSaved, 'تم حفظ مدد الاحتفاظ بالبيانات.');
  const [confirmShort, setConfirmShort] = useState(false);

  const save = async (e, confirmShort = false) => {
    e?.preventDefault();
    const v = validateRetention(vals);
    setErrors(v);
    if (Object.keys(v).length) return;
    const cur = retentionPayload(pick(settings));
    const next = retentionPayload(vals);
    // Shortening the retention is destructive and cannot be undone by a later change: confirm first.
    if (next.order_retention_days < cur.order_retention_days && !confirmShort) { setConfirmShort(true); return; }
    setConfirmShort(false);
    await run(next, null);
  };

  return (
    <form id="settings-retention" className={hc.card} onSubmit={save} noValidate>
      <div className={hc.head}>
        <div className={hc.titleWrap}><Archive size={18} aria-hidden="true" /><h2 className={hc.title}>الاحتفاظ بالبيانات</h2></div>
      </div>
      <div className={hc.body}>
        <div className={styles.grid2}>
          {Object.entries(RETENTION_LIMITS).map(([k, { min, max, label }]) => (
            <div key={k} className={styles.field}>
              <label className={styles.label} htmlFor={`ret-${k}`}>{label}</label>
              <input id={`ret-${k}`} className={`${styles.input} ${errors[k] ? styles.bad : ''}`} inputMode="numeric" dir="ltr" value={vals[k]} onChange={(e) => setVals((p) => ({ ...p, [k]: e.target.value }))} aria-invalid={Boolean(errors[k])} aria-describedby={`ret-${k}-h`} />
              <span id={`ret-${k}-h`} className={styles.help}>من {min} إلى {max}.</span>
              {errors[k] ? <p className={styles.err} role="alert">{errors[k]}</p> : null}
            </div>
          ))}
        </div>
        <p className={hc.note}>بعد مدة الاحتفاظ تُخفَّض بيانات الطلبات المنتهية. مهلة الحذف هي الوقت الذي يستطيع فيه العميل التراجع عن طلب حذف حسابه. الطلبات الجارية لا تُمسّ.</p>
        <SaveError err={err} />
      </div>
      <div className={hc.foot}>
        <button type="submit" className={`${hc.btn} ${hc.btnPrimary}`} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
      </div>
      <ConfirmDialog
        isOpen={confirmShort}
        onClose={() => setConfirmShort(false)}
        onConfirm={() => save(null, true)}
        title="تقصير مدة الاحتفاظ"
        message="سيتم تخفيض بيانات الطلبات المنتهية الأقدم من المدة الجديدة في التشغيل القادم، ولا يمكن استعادتها بالتراجع عن الإعداد."
        confirmText="تقصير المدة"
        variant="danger"
        loading={saving}
      />
    </form>
  );
}

/** Reviewer account for store review. Off by default; the code is shown once and never again. */
export function ReviewerCard({ settings, onSaved }) {
  const stored = settings?.reviewer_account || {};
  const [enabled, setEnabled] = useState(Boolean(stored.enabled));
  const [email, setEmail] = useState(stored.email || '');
  const [code, setCode] = useState('');
  const [shownCode, setShownCode] = useState(''); // lives in memory only, cleared on dismiss/unmount
  const [errors, setErrors] = useState({});
  const [confirmOn, setConfirmOn] = useState(false);
  const { run, saving, err } = useSavePatch(settings, onSaved, 'تم حفظ حساب المراجعة.');
  useEffect(() => () => setShownCode(''), []);
  useEffect(() => { setEnabled(Boolean(settings?.reviewer_account?.enabled)); setEmail(settings?.reviewer_account?.email || ''); }, [settings?.reviewer_account?.enabled, settings?.reviewer_account?.email]);

  const codeSet = Boolean(stored.code_set);

  const doSave = async () => {
    const payload = reviewerPayload({ enabled, email, code });
    const ok = await run(payload, null);
    if (ok) {
      if (code) setShownCode(code); // the only time the code is visible
      setCode('');
    }
    setConfirmOn(false);
  };

  const submit = (e) => {
    e.preventDefault();
    const v = validateReviewer({ enabled, email, code }, { codeSet });
    setErrors(v);
    if (Object.keys(v).length) return;
    if (enabled && !stored.enabled) setConfirmOn(true);
    else doSave();
  };

  return (
    <form id="settings-reviewer" className={hc.card} onSubmit={submit} noValidate>
      <div className={hc.head}>
        <div className={hc.titleWrap}><ShieldCheck size={18} aria-hidden="true" /><h2 className={hc.title}>حساب مراجعة المتجر</h2></div>
        <span className={hc.state}>{stored.enabled ? 'مفعّل' : 'متوقف'}</span>
      </div>
      <div className={hc.body}>
        <p className={hc.alertWarning}>فعّل هذا الحساب فقط أثناء مراجعة المتجر لدى متاجر التطبيقات، وأوقفه بعد انتهائها. يدخل المراجع ببريده والرمز ويعمل كعميل عادي دون صلاحيات إدارية.</p>
        <label className={styles.check}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span>تفعيل حساب المراجعة</span>
        </label>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="rev-email">بريد حساب المراجعة</label>
          <input id="rev-email" type="email" dir="ltr" className={`${styles.input} ${errors.email ? styles.bad : ''}`} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} autoComplete="off" />
          {errors.email ? <p className={styles.err} role="alert">{errors.email}</p> : <span className={styles.help}>يجب أن يكون حساب عميل، لا مدير ولا موظف.</span>}
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="rev-code">رمز الدخول</label>
          <div className={styles.row}>
            <input id="rev-code" className={`${styles.input} ${errors.code ? styles.bad : ''}`} style={{ flex: '1 1 200px' }} dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder={codeSet ? 'محفوظ. اكتب رمزاً جديداً لتغييره' : ''} aria-invalid={Boolean(errors.code)} autoComplete="off" />
            <button type="button" className={hc.btn} onClick={() => setCode(generateReviewerCode())}>إنشاء رمز</button>
          </div>
          {errors.code ? <p className={styles.err} role="alert">{errors.code}</p> : <span className={styles.help}>{codeSet ? 'لا يمكن عرض الرمز المحفوظ. يُحفظ مشفّراً.' : 'يظهر الرمز مرة واحدة بعد الحفظ. انسخه وسلّمه للمراجع.'}</span>}
        </div>
        {shownCode ? (
          <div className={styles.codeBox} role="status">
            <strong>رمز الدخول (يظهر هذه المرة فقط)</strong>
            <span className={styles.code}>{shownCode}</span>
            <div className={styles.row}>
              <button type="button" className={hc.btn} onClick={() => copyText(shownCode)}><Copy size={16} aria-hidden="true" /> نسخ الرمز</button>
              <button type="button" className={hc.btn} onClick={() => setShownCode('')}>تم النسخ، إخفاء</button>
            </div>
          </div>
        ) : null}
        <SaveError err={err} />
      </div>
      <div className={hc.foot}>
        <button type="submit" className={`${hc.btn} ${hc.btnPrimary}`} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
      </div>
      <ConfirmDialog
        isOpen={confirmOn}
        onClose={() => setConfirmOn(false)}
        onConfirm={doSave}
        title="تفعيل حساب المراجعة"
        message="سيتمكن حامل الرمز من الدخول إلى المتجر كعميل. أوقف الحساب بعد انتهاء المراجعة."
        confirmText="تفعيل"
        variant="warning"
        loading={saving}
      />
    </form>
  );
}

/** Trust points (trust_points): up to 3 short points shown under the price. Without any, the storefront shows none. */
export function TrustPointsCard({ settings, onSaved }) {
  const [rows, setRows] = useState(() => parseTrustPoints(settings?.trust_points));
  const [errors, setErrors] = useState({});
  useEffect(() => { setRows(parseTrustPoints(settings?.trust_points)); }, [settings?.trust_points]);
  const { run, saving, err } = useSavePatch(settings, onSaved, 'تم حفظ نقاط الثقة.');
  const set = (i, patch) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x))); setErrors({}); };
  // 422 from the API (for example a banned marketing phrase) is shown under the list.
  const serverMsg = err?.fields?.trust_points || null;

  const save = async (e) => {
    e.preventDefault();
    const v = validateTrustPoints(rows);
    setErrors(v);
    if (Object.keys(v).length) return;
    await run(trustPointsPayload(rows), { trust_points: settings?.trust_points ?? [] });
  };

  return (
    <form id="settings-trust" className={hc.card} onSubmit={save} noValidate>
      <div className={hc.head}>
        <div className={hc.titleWrap}><ShieldCheck size={18} aria-hidden="true" /><h2 className={hc.title}>نقاط الثقة</h2></div>
      </div>
      <div className={hc.body}>
        <p className={hc.note}>حتى {TRUST_LIMITS.max} نقاط قصيرة. العنوان حتى {TRUST_LIMITS.title} حرفًا والنص حتى {TRUST_LIMITS.sub}. بدونها لا يعرض المتجر شيئًا.</p>
        {rows.map((r, i) => (
          <div key={i} className={styles.dayRow}>
            <div className={styles.dayInputs} role="group" aria-label={`النقطة ${i + 1}`}>
              <label className={styles.field}>
                <span className={styles.help}>الأيقونة</span>
                <select className={styles.input} value={r.icon} onChange={(e) => set(i, { icon: e.target.value })}>
                  {TRUST_ICONS.some((x) => x.value === r.icon) ? null : <option value={r.icon}>{r.icon}</option>}
                  {TRUST_ICONS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                <span className={styles.help}>العنوان ({r.title.length}/{TRUST_LIMITS.title})</span>
                <input className={`${styles.input} ${errors[i]?.title ? styles.bad : ''}`} value={r.title} maxLength={TRUST_LIMITS.title + 12} onChange={(e) => set(i, { title: e.target.value })} aria-invalid={Boolean(errors[i]?.title)} />
              </label>
              <label className={styles.field}>
                <span className={styles.help}>النص ({r.sub.length}/{TRUST_LIMITS.sub})</span>
                <input className={`${styles.input} ${errors[i]?.sub ? styles.bad : ''}`} value={r.sub} maxLength={TRUST_LIMITS.sub + 12} onChange={(e) => set(i, { sub: e.target.value })} aria-invalid={Boolean(errors[i]?.sub)} />
              </label>
              <label className={styles.check}>
                <input type="checkbox" checked={r.active} onChange={(e) => set(i, { active: e.target.checked })} />
                <span>ظاهرة</span>
              </label>
              <button type="button" className={`${hc.btn}`} onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setErrors({}); }} aria-label={`حذف النقطة ${i + 1}`}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
              {errors[i]?.title ? <p className={styles.err} role="alert">{errors[i].title}</p> : null}
              {errors[i]?.sub ? <p className={styles.err} role="alert">{errors[i].sub}</p> : null}
            </div>
          </div>
        ))}
        {rows.length < TRUST_LIMITS.max ? (
          <button type="button" className={hc.btn} onClick={() => setRows((x) => [...x, { icon: 'shield-check', title: '', sub: '', active: true }])}>
            <Plus size={16} aria-hidden="true" /> <span>إضافة نقطة</span>
          </button>
        ) : null}
        {serverMsg ? <p className={styles.err} role="alert" data-testid="trust-server-error">{String(serverMsg)}</p> : null}
        <SaveError err={serverMsg ? null : err} />
      </div>
      <div className={hc.foot}>
        <button type="submit" className={`${hc.btn} ${hc.btnPrimary}`} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ نقاط الثقة'}</button>
      </div>
    </form>
  );
}
