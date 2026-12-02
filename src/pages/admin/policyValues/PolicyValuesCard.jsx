import React, { useContext, useEffect, useMemo, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { adminApi } from '../../../api/admin';
import { describeApiError, fieldErrors } from '../../../api/errorMapper';
import { AuthContext } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import {
  POLICY_FIELDS, formFromValues, policyPayload, splitPolicyError, validatePolicyValues,
} from './policyValuesLogic';
import hc from '../../../features/hosting/hosting.module.css';
import styles from '../../../features/settings/settings.module.css';

/**
 * 'بيانات السياسات': the 13 owner values the stored pages print through {{tokens}}. Arabic text plus an optional
 * English text where the API supports {ar, en}. Grace and retention days are the REAL deletion settings.
 * @param {{settings: object|null, onSaved?: (patch: object) => void}} props
 */
export default function PolicyValuesCard({ settings, onSaved }) {
  const { success } = useToast();
  // Only the owner/admin may edit; staff read the values (the API answers 403 to staff writes).
  const readOnly = useContext(AuthContext)?.user?.role !== 'admin';
  const stored = settings?.policy_values;
  const original = useMemo(() => formFromValues(stored), [stored]);
  const [form, setForm] = useState(original);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  useEffect(() => { setForm(original); }, [original]);

  const payload = useMemo(() => policyPayload(form, original), [form, original]);
  const dirty = Object.keys(payload).length > 0;

  const edit = (key, lang, value) => {
    setForm((f) => ({ ...f, [key]: { ...f[key], [lang]: value } }));
    setErrors((e) => (e[key] || e[`${key}.en`] ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key && k !== `${key}.en`)) : e));
  };

  const save = async (e) => {
    e.preventDefault();
    if (readOnly || saving || !dirty) return;
    const v = validatePolicyValues(form, Object.keys(payload));
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    setSaveError(null);
    try {
      await adminApi.updateSettings({ policy_values: payload });
      const merged = { ...(stored || {}), ...payload };
      const patch = { policy_values: merged };
      if (payload.grace_days !== undefined) patch.account_deletion_grace_days = Number(payload.grace_days);
      if (payload.retention_days !== undefined) patch.order_retention_days = Number(payload.retention_days);
      onSaved?.(patch);
      success('تم حفظ بيانات السياسات.');
    } catch (err) {
      const d = describeApiError(err, 'تعذر الحفظ. حاول مجدداً.');
      const f = fieldErrors(err);
      const { key, message } = splitPolicyError(f.policy_values || '');
      if (key) setErrors({ [key]: message });
      else setSaveError({ message: f.policy_values || d.message, requestId: d.requestId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="settings-policy-values" className={hc.card} onSubmit={save} noValidate>
      <div className={hc.head}>
        <div className={hc.titleWrap}><ScrollText size={18} aria-hidden="true" /><h2 className={hc.title}>بيانات السياسات</h2></div>
      </div>
      <div className={hc.body}>
        {readOnly && <p className={hc.note} role="note">التعديل متاح للمدير فقط</p>}
        <p className={hc.note}>
          هذه القيم تظهر في صفحات الخصوصية والشروط والتوصيل عبر الرموز. مهلة الحذف ومدة الاحتفاظ هما الإعدادان الفعليان
          لحذف الحسابات وتخفيض بيانات الطلبات، وتتغير معهما في قسم الاحتفاظ بالبيانات.
        </p>
        {POLICY_FIELDS.map((f) => {
          const id = `pv-${f.key}`;
          const err = errors[f.key];
          const errEn = errors[`${f.key}.en`];
          const Tag = f.kind === 'long' ? 'textarea' : 'input';
          const common = { rows: f.kind === 'long' ? 3 : undefined };
          return (
            <div key={f.key} className={styles.field}>
              <label className={styles.label} htmlFor={id}>{f.label}</label>
              {f.kind === 'date' ? (
                <input id={id} type="date" dir="ltr" className={`${styles.input} ${err ? styles.bad : ''}`} value={form[f.key].ar} onChange={(e) => edit(f.key, 'ar', e.target.value)} aria-invalid={Boolean(err)} disabled={readOnly} aria-describedby={`${id}-h`} />
              ) : f.kind === 'days' ? (
                <input id={id} inputMode="numeric" dir="ltr" className={`${styles.input} ${err ? styles.bad : ''}`} value={form[f.key].ar} onChange={(e) => edit(f.key, 'ar', e.target.value)} aria-invalid={Boolean(err)} disabled={readOnly} aria-describedby={`${id}-h`} />
              ) : (
                <Tag id={id} {...common} type={f.kind === 'email' ? 'email' : undefined} dir={f.kind === 'email' ? 'ltr' : 'rtl'} className={`${styles.input} ${err ? styles.bad : ''}`} value={form[f.key].ar} onChange={(e) => edit(f.key, 'ar', e.target.value)} aria-invalid={Boolean(err)} disabled={readOnly} aria-describedby={`${id}-h`} />
              )}
              <span id={`${id}-h`} className={styles.help}>
                {f.help} الرمز: <bdi dir="ltr">{`{{${f.key}}}`}</bdi>
                {f.kind === 'days' ? ` من ${f.min} إلى ${f.max}.` : ''}
              </span>
              {err ? <p className={styles.err} role="alert">{err}</p> : null}
              {f.bilingual ? (
                <>
                  <label className={styles.label} htmlFor={`${id}-en`}>{f.label}، بالإنجليزية (اختياري)</label>
                  <Tag id={`${id}-en`} {...common} dir="ltr" className={`${styles.input} ${errEn ? styles.bad : ''}`} value={form[f.key].en} onChange={(e) => edit(f.key, 'en', e.target.value)} aria-invalid={Boolean(errEn)} disabled={readOnly} />
                  {errEn ? <p className={styles.err} role="alert">{errEn}</p> : null}
                </>
              ) : null}
            </div>
          );
        })}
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
    </form>
  );
}
