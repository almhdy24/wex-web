import React, { useReducer, useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Sheet from '../common/Sheet';
import Input from '../common/Input';
import DateText from '../common/DateText';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { accountApi } from '../../api/account';
import { authApi } from '../../api/auth';
import { describeApiError, fieldErrors } from '../../api/errorMapper';
import { buildApiErrorToast } from '../../utils/apiToast';
import { deletionReducer, initialDeletionState, normalizeDeletionCode, isDeletionCode } from '../../utils/deletionFlow';
import { buildExportBlob, downloadExport } from '../../utils/accountExport';
import { wipeAllBrowserData } from '../../utils/privacy';
import styles from './DeleteAccountSection.module.css';

/**
 * Data export and account deletion for the signed-in customer.
 * Deletion = mailed code -> DELETE /account/request-deletion -> a scheduled date from GET /me, cancellable.
 * Signing out follows a successful request (the API revokes the sessions).
 */
export default function DeleteAccountSection() {
  const { user, updateUserProfile, logout } = useAuth();
  const { success, error: toastError } = useToast();
  const [state, dispatch] = useReducer(deletionReducer, user?.deletion_scheduled_at, initialDeletionState);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    dispatch({ type: 'SYNC', scheduledAt: user?.deletion_scheduled_at || null });
  }, [user?.deletion_scheduled_at]);

  const sendCode = async () => {
    dispatch({ type: 'REQUEST_CODE', now: Date.now() });
    try {
      await accountApi.requestDeletionCode();
      dispatch({ type: 'CODE_SENT', now: Date.now() });
    } catch (err) {
      dispatch({ type: 'CODE_FAILED', error: describeApiError(err, 'تعذر إرسال الرمز. أعد المحاولة').message });
    }
  };

  const openSheet = () => {
    setOpen(true);
    setCode('');
    if (state.status === 'idle') sendCode();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!isDeletionCode(code)) {
      dispatch({ type: 'SUBMIT' });
      dispatch({ type: 'SUBMIT_FAILED', error: 'أدخل الرمز المكوّن من 6 أرقام' });
      document.getElementById('account-delete-code')?.focus();
      return;
    }
    dispatch({ type: 'SUBMIT' });
    try {
      await accountApi.requestDeletion({ code });
      let scheduledAt = null;
      try {
        const me = await authApi.getMe();
        scheduledAt = me?.data?.deletion_scheduled_at || null;
        if (me?.data) updateUserProfile(me.data);
      } catch {
        // the date shows on the next profile load
      }
      dispatch({ type: 'SCHEDULED', scheduledAt });
      setOpen(false);
      success('تم تسجيل طلب حذف الحساب');
      wipeAllBrowserData();
      await logout();
    } catch (err) {
      const msg = fieldErrors(err).code || describeApiError(err, 'تعذر تنفيذ الطلب. أعد المحاولة').message;
      dispatch({ type: 'SUBMIT_FAILED', error: msg });
      document.getElementById('account-delete-code')?.focus();
    }
  };

  const cancel = async () => {
    dispatch({ type: 'CANCEL' });
    try {
      await accountApi.cancelDeletion();
      dispatch({ type: 'CANCELLED' });
      updateUserProfile({ deletion_scheduled_at: null });
      success('تم إلغاء طلب الحذف');
    } catch (err) {
      dispatch({ type: 'CANCEL_FAILED', error: describeApiError(err, 'تعذر إلغاء الطلب. أعد المحاولة').message });
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const res = await accountApi.exportData();
      const ok = downloadExport(buildExportBlob(res?.data ?? res));
      if (ok) success('تم تنزيل بياناتك');
      else toastError('تعذر تنزيل الملف على هذا المتصفح');
    } catch (err) {
      toastError(buildApiErrorToast(err, 'تعذر تصدير البيانات. أعد المحاولة'));
    } finally {
      setExporting(false);
    }
  };

  const busy = state.status === 'sending_code' || state.status === 'submitting';

  return (
    <div className={styles.section}>
      <h2 className={styles.title}>بياناتك وحسابك</h2>

      <div className={styles.block}>
        <p className={styles.text}>نزّل نسخة من بياناتك بصيغة JSON: الملف الشخصي والطلبات والمفضلة وتفضيلات الإشعارات.</p>
        <Button variant="secondary" icon={Download} onClick={exportData} loading={exporting}>تنزيل بياناتي</Button>
      </div>

      <div className={styles.block}>
        {state.status === 'scheduled' || state.status === 'cancelling' ? (
          <>
            <p className={styles.text} role="status">
              طلب حذف حسابك مسجّل، ويُنفَّذ بتاريخ {state.scheduledAt ? <DateText value={state.scheduledAt} /> : 'سيظهر عند تحديث الصفحة'}.
              يمكنك الإلغاء قبل هذا التاريخ.
            </p>
            {state.error && <p className={styles.error} role="alert">{state.error}</p>}
            <Button variant="secondary" onClick={cancel} loading={state.status === 'cancelling'}>إلغاء طلب الحذف</Button>
          </>
        ) : (
          <>
            <p className={styles.text}>
              حذف الحساب يزيل بياناتك الشخصية بعد مهلة، ويمكنك إلغاء الطلب خلالها. تبقى سجلات الطلبات دون بيانات تعريفية.
            </p>
            <Button variant="danger" icon={Trash2} onClick={openSheet}>حذف الحساب</Button>
          </>
        )}
      </div>

      <Sheet
        isOpen={open}
        onClose={() => !busy && setOpen(false)}
        title="تأكيد حذف الحساب"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>تراجع</Button>
            <Button type="submit" form="account-delete-form" variant="danger" loading={state.status === 'submitting'}>حذف الحساب</Button>
          </>
        }
      >
        <form id="account-delete-form" onSubmit={submit} noValidate className={styles.form}>
          <p className={styles.text}>
            أرسلنا رمزًا من 6 أرقام إلى بريدك الإلكتروني. أدخله لتأكيد الطلب. سيُسجَّل خروجك بعد التأكيد.
          </p>
          <Input
            id="account-delete-code"
            name="code"
            label="رمز التأكيد"
            value={code}
            onChange={(e) => setCode(normalizeDeletionCode(e.target.value))}
            autoComplete="one-time-code"
            inputMode="numeric"
            enterKeyHint="done"
            dir="ltr"
            maxLength={6}
            error={state.error || undefined}
          />
          <Button variant="tertiary" onClick={sendCode} disabled={busy || Date.now() < state.resendAt}>إعادة إرسال الرمز</Button>
        </form>
      </Sheet>
    </div>
  );
}
