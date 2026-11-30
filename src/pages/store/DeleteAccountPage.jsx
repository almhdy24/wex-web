import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { accountApi } from '../../api/account';
import { normalizeDeletionCode, isDeletionCode, publicDeletionErrorMessage, RESEND_SECONDS } from '../../utils/deletionFlow';
import { clearPersonalData } from '../../utils/privacy';
import styles from './DeleteAccountPage.module.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public /delete-account for people who cannot sign in. Two steps, and the page never says whether an
 * account exists: step 1 always answers the same, a wrong code and an unknown email fail the same way.
 * Signed-in customers are sent to the account page, where deletion is a re-authenticated flow.
 */
export default function DeleteAccountPage() {
  const { isAuthenticated } = useAuth();
  const { error: toastError } = useToast();
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [step, setStep] = useState('email'); // email | code | done
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const focusId = (id) => document.getElementById(id)?.focus();

  // Fixed text for 4xx (no account enumeration); the server's words only for throttling and 5xx.
  const fail = (err, id, which) => {
    setFieldError(publicDeletionErrorMessage(err, which));
    if (err?.status >= 500 && err?.requestId) toastError(`رقم المرجع: ${err.requestId}`);
    focusId(id);
  };

  useEffect(() => {
    if (step !== 'code') return undefined;
    focusId('delete-code');
    const t = setInterval(() => setNow(Date.now()), 1000); // local clock only, no requests
    return () => clearInterval(t);
  }, [step]);

  const resend = async () => {
    if (busy || Date.now() < resendAt) return;
    setBusy(true);
    setFieldError('');
    try {
      await accountApi.publicDeletionRequest(email.trim());
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
      setNow(Date.now());
    } catch (err) {
      fail(err, 'delete-code', 'email');
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = async (e) => {
    e.preventDefault();
    if (busy) return;
    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) {
      setFieldError('أدخل بريدًا إلكترونيًا صحيحًا');
      focusId('delete-email');
      return;
    }
    setBusy(true);
    setFieldError('');
    try {
      await accountApi.publicDeletionRequest(clean);
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
      setStep('code');
    } catch (err) {
      fail(err, 'delete-email', 'email');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!isDeletionCode(code)) {
      setFieldError('أدخل الرمز المكوّن من 6 أرقام');
      focusId('delete-code');
      return;
    }
    setBusy(true);
    setFieldError('');
    try {
      await accountApi.publicDeletionConfirm({ email: email.trim(), code });
      clearPersonalData();
      setStep('done');
    } catch (err) {
      fail(err, 'delete-code', 'code');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" title="حذف الحساب" showBack backTo="/" showCart={false} />
      <Page className={styles.container}>
        <section className={styles.card}>
          <p className={styles.srOnly} role="status">{step === 'code' ? 'أُرسل الرمز إن كان الحساب موجودًا' : step === 'done' ? 'تم استلام الطلب' : ''}</p>
          {isAuthenticated && (
            <>
              <p className={styles.text}>أنت مسجّل الدخول. يتم حذف الحساب من صفحة حسابي بعد تأكيد الرمز.</p>
              <Link to="/account?tab=security" className={styles.linkBtn}>الانتقال إلى حسابي</Link>
            </>
          )}

          {!isAuthenticated && step === 'email' && (
            <form onSubmit={submitEmail} noValidate className={styles.form}>
              <p className={styles.text}>
                أدخل البريد الإلكتروني المرتبط بحسابك. سنرسل رمزًا إلى هذا البريد إن كان الحساب موجودًا.
              </p>
              <Input
                id="delete-email"
                name="email"
                type="email"
                label="البريد الإلكتروني"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                enterKeyHint="send"
                dir="ltr"
                error={fieldError}
                autoCapitalize="none"
                spellCheck={false}
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>إرسال الرمز</Button>
            </form>
          )}

          {!isAuthenticated && step === 'code' && (
            <form onSubmit={submitCode} noValidate className={styles.form}>
              <p className={styles.text}>
                إن كان الحساب موجودًا فقد أرسلنا رمزًا من 6 أرقام. أدخله لتأكيد طلب الحذف. لا نكشف إن كان البريد مسجلًا.
              </p>
              <Input
                id="delete-code"
                name="code"
                label="رمز التأكيد"
                value={code}
                onChange={(e) => setCode(normalizeDeletionCode(e.target.value))}
                autoComplete="one-time-code"
                inputMode="numeric"
                enterKeyHint="done"
                dir="ltr"
                error={fieldError}
                maxLength={6}
              />
              <Button type="submit" variant="danger" fullWidth loading={busy}>تأكيد طلب الحذف</Button>
              <p className={styles.hint}>ينتهي الرمز بعد وقت قصير. إن لم يصلك فتحقق من البريد غير المرغوب فيه.</p>
              <Button type="button" variant="tertiary" onClick={resend} disabled={busy || now < resendAt}>
                {now < resendAt ? `إعادة إرسال الرمز بعد ${Math.ceil((resendAt - now) / 1000)} ثانية` : 'إعادة إرسال الرمز'}
              </Button>
              <Button type="button" variant="tertiary" onClick={() => { setStep('email'); setCode(''); setFieldError(''); }}>
                تغيير البريد
              </Button>
            </form>
          )}

          {!isAuthenticated && step === 'done' && (
            <div className={styles.done} role="status">
              <CheckCircle2 size={32} aria-hidden="true" className={styles.doneIcon} />
              <h2 className={styles.doneTitle}>تم استلام الطلب</h2>
              <p className={styles.text}>
                إن كان الحساب موجودًا فسيُحذف بعد مهلة الحذف، ويمكنك إلغاء الطلب بتسجيل الدخول خلالها.
              </p>
              <Link to="/login" className={styles.linkBtn}>تسجيل الدخول لإلغاء الطلب</Link>
              <Link to="/" className={styles.linkBtn}>العودة إلى المتجر</Link>
            </div>
          )}
        </section>
      </Page>
    </div>
  );
}
