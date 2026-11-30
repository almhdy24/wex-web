import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mail, RefreshCw, Send } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError } from '../../api/errorMapper';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import StorageMeter from '../hosting/StorageMeter';
import { quotaState, ratioPercent } from '../hosting/hostingLogic';
import {
  TEMPLATE_GROUPS, applyEmailPatch, buildEmailPatch, limitsSentence, templateName, testEmailError, toggleToastText, undoEmailPatch,
} from './emailLogic';
import styles from '../hosting/hosting.module.css';

function Switch({ id, checked, onChange, disabled, labelledBy, describedBy }) {
  return (
    <button
      type="button" id={id} role="switch" aria-checked={checked} aria-labelledby={labelledBy} aria-describedby={describedBy}
      className={`${styles.switch} ${checked ? styles.switchOn : ''}`} onClick={() => onChange(!checked)} disabled={disabled}
    />
  );
}

/** Settings card 'البريد الإلكتروني': master switch, per-template toggles, quota, test mail. */
export default function EmailCard() {
  const { actionToast, success, apiError } = useToast();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const current = useRef({ enabled: true, templates: {} });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getEmailStatus();
      setStatus(res?.data || null);
      current.current = { enabled: Boolean(res?.data?.enabled), templates: res?.data?.templates || {} };
    } catch (e) {
      setError(describeApiError(e, 'تعذر تحميل حالة البريد').message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = useCallback(async (change, { undo = true } = {}) => {
    const before = current.current;
    const patch = buildEmailPatch(before, change);
    if (Object.keys(patch).length === 0) return;
    setSaving(true);
    try {
      await adminApi.updateSettings(patch);
      current.current = applyEmailPatch(before, patch);
      setStatus((s) => (s ? { ...s, enabled: current.current.enabled, templates: current.current.templates } : s));
      if (undo) {
        actionToast(toggleToastText(patch), { label: 'تراجع', onClick: () => save(undoEmailPatch(before, patch), { undo: false }) });
      } else {
        success('تم التراجع عن التغيير');
      }
    } catch (e) {
      apiError(e, 'تعذر حفظ إعداد البريد');
    } finally {
      setSaving(false);
    }
  }, [actionToast, success, apiError]);

  const sendTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await adminApi.sendTestEmail();
      setTestResult({ ok: true, text: `أُرسلت رسالة تجريبية إلى ${res?.data?.to || 'بريدك'}. قد تتأخر دقائق.` });
      load();
    } catch (e) {
      const own = testEmailError(e);
      if (own) setTestResult({ ok: false, text: own });
      else {
        const d = describeApiError(e, 'تعذر إرسال الرسالة التجريبية');
        setTestResult({ ok: false, text: d.message });
        if (d.showReference) apiError(e, 'تعذر إرسال الرسالة التجريبية');
      }
    } finally {
      setTesting(false);
    }
  };

  const enabled = Boolean(status?.enabled);
  const tpl = status?.templates || {};
  const lastError = status?.last_error;

  return (
    <section className={styles.card} id="settings-email" aria-labelledby="email-title" aria-busy={loading}>
      <div className={styles.head}>
        <div className={styles.titleWrap}>
          <Mail size={18} color="var(--color-primary)" aria-hidden="true" />
          <h2 className={styles.title} id="email-title">البريد الإلكتروني</h2>
        </div>
        <button type="button" className={styles.btn} onClick={load} disabled={loading}>
          <RefreshCw size={16} aria-hidden="true" />
          <span>{loading ? 'جارٍ التحديث' : 'تحديث'}</span>
        </button>
      </div>
      <div className={styles.body}>
        {error ? <p className={`${styles.alert} ${styles.alertBlocked}`} role="alert">{error}</p> : null}
        {!status && loading ? <p className={styles.note}>جارٍ تحميل الحالة</p> : null}
        {status ? (
          <>
            <p className={`${styles.alert} ${styles.alertInfo}`}>
              الاستضافة الحالية تسمح بنحو 50 رسالة في اليوم. لذلك تعمل رسائل قليلة افتراضياً، ويمكنك تفعيل غيرها بحسب حاجتك. {limitsSentence(status)}
            </p>

            <div className={styles.toggleRow}>
              <div className={styles.toggleText}>
                <span className={styles.toggleName} id="email-master-label">إرسال رسائل البريد</span>
                <span className={styles.note} id="email-master-hint">عند الإيقاف لا تُرسل أي رسالة من القوائم أدناه. رموز تسجيل الدخول وحذف الحساب تُرسل دائماً ولا تتأثر بهذا المفتاح.</span>
              </div>
              <Switch id="email-master" checked={enabled} disabled={saving} labelledBy="email-master-label" describedBy="email-master-hint" onChange={(v) => (v ? save({ enabled: true }) : setConfirmOff(true))} />
            </div>

            {TEMPLATE_GROUPS.map((g) => (
              <fieldset key={g.id} className={styles.group} disabled={!enabled}>
                <legend className={styles.legend}>{g.title}</legend>
                {g.items.map((it) => (
                  <div key={it.key} className={styles.toggleRow}>
                    <div className={styles.toggleText}>
                      <span className={styles.toggleName} id={`et-${it.key}-l`}>{it.name}</span>
                      <span className={styles.note} id={`et-${it.key}-d`}>{it.text} الافتراضي: {it.defaultOn ? 'مفعّلة' : 'متوقفة'}.</span>
                    </div>
                    <Switch id={`et-${it.key}`} checked={Boolean(tpl[it.key])} disabled={saving || !enabled} labelledBy={`et-${it.key}-l`} describedBy={`et-${it.key}-d`} onChange={(v) => save({ templates: { [it.key]: v } })} />
                  </div>
                ))}
              </fieldset>
            ))}

            <div className={styles.sec}>
              <h3 className={styles.secTitle}>الاستخدام</h3>
              <StorageMeter label="اليوم" usedText={String(status.today?.sent ?? 0)} limitText={String(status.today?.limit ?? '')} percent={ratioPercent(status.today?.sent, status.today?.limit)} state={quotaState(status.today?.sent, status.today?.limit)} showMessage={false} />
              <StorageMeter label="هذه الساعة" usedText={String(status.hour?.sent ?? 0)} limitText={String(status.hour?.limit ?? '')} percent={ratioPercent(status.hour?.sent, status.hour?.limit)} state={quotaState(status.hour?.sent, status.hour?.limit)} showMessage={false} />
              <p className={styles.note}>يُحجز جزء من الحد لرموز الدخول حتى لا تتعطل. عند بلوغ الحد تُتخطى بقية الرسائل ولا تُعاد.</p>
              <dl className={styles.dl}>
                <dt>في الانتظار</dt><dd className={styles.num}>{status.queue_depth ?? 0}</dd>
                <dt>متخطاة لأن الرسالة متوقفة</dt><dd className={styles.num}>{status.skipped?.disabled ?? 0}</dd>
                <dt>متخطاة لبلوغ الحد</dt><dd className={styles.num}>{status.skipped?.quota ?? 0}</dd>
                <dt>فشلت</dt><dd className={styles.num}>{status.failed ?? 0}</dd>
              </dl>
              {lastError ? (
                <p className={`${styles.alert} ${styles.alertWarning}`} role="status">
                  آخر خطأ في الإرسال ({templateName(lastError.template)}): {lastError.message}
                </p>
              ) : <p className={styles.note}>لا أخطاء إرسال مسجلة.</p>}
            </div>
          </>
        ) : null}
      </div>
      {status ? (
        <div className={styles.foot}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={sendTest} disabled={testing}>
            <Send size={16} aria-hidden="true" />
            <span>{testing ? 'جارٍ الإرسال' : 'إرسال رسالة تجريبية'}</span>
          </button>
          <span className={styles.note}>تصل إلى بريدك أنت، بحد 3 رسائل في الساعة، وتُحسب من الحد اليومي.</span>
          <p className={`${styles.note}`} role={testResult && !testResult.ok ? 'alert' : 'status'} style={{ flexBasis: '100%', color: testResult && !testResult.ok ? 'var(--wex-danger-text)' : undefined }}>
            {testResult?.text || ''}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={confirmOff} onClose={() => setConfirmOff(false)} loading={saving}
        title="إيقاف البريد الإلكتروني"
        description="لن يصل العملاء ولا الإدارة أي بريد عن الطلبات أو الدفع أو الحساب. رموز الدخول وحذف الحساب تبقى تُرسل. يمكنك التراجع بعد الحفظ."
        confirmLabel="إيقاف البريد" cancelLabel="إبقاؤه يعمل" variant="warning"
        onConfirm={async () => { await save({ enabled: false }); setConfirmOff(false); }}
      />
    </section>
  );
}
