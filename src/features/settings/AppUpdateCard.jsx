import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { AuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import LeaveGuard from '../../pages/admin/productForm/LeaveGuard';
import { appUpdateFromSettings, appUpdatePayload, validateAppUpdate, orderWarning, raisesMin } from './appUpdateLogic';
import hc from '../hosting/hosting.module.css';
import styles from './settings.module.css';

const FIELDS = [
  { key: 'min_supported_version', label: 'الحد الأدنى المدعوم', placeholder: '1.3.0', help: 'التطبيقات الأقدم من هذا الإصدار لا تعمل حتى يحدّث المستخدم. استخدمه بحذر.' },
  { key: 'latest_version', label: 'أحدث إصدار', placeholder: '1.3.0', help: 'يظهر للمستخدمين عرض تحديث اختياري عندما يكون إصدارهم أقدم.' },
  { key: 'store_url', label: 'رابط المتجر', placeholder: 'https://play.google.com/store/apps/details?id=com.wextechnology.wex_app', help: 'يُستخدم لزر التحديث وطلب التقييم. اتركه فارغًا حتى يُنشر التطبيق في المتجر.' },
];

/**
 * 'تحديث التطبيق': the update settings /app-config exposes. Only changed keys are sent; raising the minimum asks first
 * because it forces every older install to update. Staff read, the owner/admin edits.
 * @param {{settings: object|null, onSaved?: (patch: object) => void}} props
 */
export default function AppUpdateCard({ settings, onSaved }) {
  const { success } = useToast();
  const readOnly = useContext(AuthContext)?.user?.role !== 'admin';
  const original = useMemo(() => appUpdateFromSettings(settings), [settings?.min_supported_version, settings?.latest_version, settings?.store_url]); // eslint-disable-line react-hooks/exhaustive-deps
  const [form, setForm] = useState(original);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [confirmRaise, setConfirmRaise] = useState(false);
  useEffect(() => { setForm(original); }, [original]);

  const payload = appUpdatePayload(form, original);
  const dirty = Object.keys(payload).length > 0;
  const warning = orderWarning(form, original);

  const edit = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e));
  };

  const send = async () => {
    setConfirmRaise(false);
    setSaving(true);
    setSaveError(null);
    try {
      await adminApi.updateSettings(payload);
      onSaved?.(payload);
      success('تم حفظ إعدادات تحديث التطبيق.');
    } catch (err) {
      const d = describeApiError(err, 'تعذر الحفظ. حاول مجدداً.');
      const f = fieldErrors(err);
      const mine = Object.fromEntries(FIELDS.filter((x) => f[x.key]).map((x) => [x.key, f[x.key]]));
      if (Object.keys(mine).length) setErrors(mine);
      else setSaveError({ message: d.message, requestId: d.requestId });
    } finally {
      setSaving(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    if (readOnly || saving || !dirty) return;
    const v = validateAppUpdate(form, original);
    setErrors(v);
    if (Object.keys(v).length) return;
    if (raisesMin(form, original)) { setConfirmRaise(true); return; }
    send();
  };

  const cancelRaise = () => { setConfirmRaise(false); setForm((f) => ({ ...f, min_supported_version: original.min_supported_version })); };

  return (
    <form id="settings-app-update" className={hc.card} onSubmit={save} noValidate>
      <LeaveGuard when={dirty && !readOnly} message="توجد تغييرات غير محفوظة" />
      <div className={hc.head}>
        <div className={hc.titleWrap}><Smartphone size={18} aria-hidden="true" /><h2 className={hc.title}>تحديث التطبيق</h2></div>
      </div>
      <div className={hc.body}>
        {readOnly && <p className={hc.note} role="note">التعديل متاح للمدير فقط</p>}
        {FIELDS.map((f) => {
          const id = `au-${f.key}`;
          const err = errors[f.key];
          return (
            <div key={f.key} className={styles.field}>
              <label className={styles.label} htmlFor={id}>{f.label}</label>
              <input id={id} dir="ltr" inputMode={f.key === 'store_url' ? 'url' : 'text'} className={`${styles.input} ${err ? styles.bad : ''}`} placeholder={f.placeholder} value={form[f.key]} onChange={(e) => edit(f.key, e.target.value)} aria-invalid={Boolean(err)} aria-describedby={`${id}-h`} disabled={readOnly} />
              <span id={`${id}-h`} className={styles.help}>{f.help}</span>
              {err ? <p className={styles.err} role="alert">{err}</p> : null}
            </div>
          );
        })}
        {warning ? <p className={hc.alertWarning} data-testid="version-order-warning">{warning}</p> : null}
        {saveError ? (
          <p className={hc.alertBlocked} role="alert">
            {saveError.message}
            {saveError.requestId ? <> رقم المرجع: <bdi dir="ltr">{saveError.requestId}</bdi></> : null}
          </p>
        ) : null}
      </div>
      {!readOnly && (
        <div className={hc.foot}>
          <button type="submit" className={`${hc.btn} ${hc.btnPrimary}`} disabled={saving || !dirty}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
        </div>
      )}
      <ConfirmDialog
        isOpen={confirmRaise}
        onClose={cancelRaise}
        onConfirm={send}
        title="رفع الحد الأدنى المدعوم"
        message={`سيُجبر كل مستخدم يملك إصدارًا أقدم من ${form.min_supported_version.trim()} على التحديث قبل أن يستخدم التطبيق.`}
        confirmText="رفع الحد الأدنى"
        variant="danger"
      />
    </form>
  );
}
