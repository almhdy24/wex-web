import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../context/AuthContext';
import { buildApiErrorToast } from '../../utils/apiToast';
import { useToast } from '../../context/ToastContext';
import { accountApi } from '../../api/account';
import { normalizeDeletionCode, isDeletionCode, publicDeletionErrorMessage, RESEND_SECONDS } from '../../utils/deletionFlow';
import { clearPersonalData } from '../../utils/privacy';
import PolicyArticle from '../../components/policy/PolicyArticle';
import LangToggle from '../../components/policy/LangToggle';
import { useContentLang } from '../../components/policy/useContentLang';
import { useShopInfo } from './PolicyPage';
import { POLICIES } from '../../content/policies';
import { DELETE_UI } from '../../content/policies/ui';
import styles from './DeleteAccountPage.module.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public /delete-account for people who cannot sign in. Two steps, and the page never says whether an
 * account exists: step 1 always answers the same, a wrong code and an unknown email fail the same way.
 * Signed-in customers are sent to the account page, where deletion is a re-authenticated flow.
 */
export default function DeleteAccountPage() {
  const { isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [lang, setLang] = useContentLang();
  const shop = useShopInfo();
  const t = DELETE_UI[lang];
  const policy = POLICIES['delete-account'];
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
    setFieldError(publicDeletionErrorMessage(err, which, lang));
    if (err?.status >= 500 && err?.requestId) addToast(buildApiErrorToast(err, publicDeletionErrorMessage(err, which, lang)));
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
      setFieldError(t.emailInvalid);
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
      setFieldError(t.codeInvalid);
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

  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return (
    <div className={styles.pageWrapper} data-policy-page="delete-account">
      <AppBar tone="navy" title={policy.title[lang]} showBack backTo="/" showCart={false} />
      <Page className={styles.container}>
        <div className={styles.toolbar}><LangToggle lang={lang} onChange={setLang} /></div>
        <PolicyArticle policy={policy} lang={lang} shop={shop} toc={false} />
        <section className={styles.card} lang={lang} dir={dir} aria-labelledby="delete-form-title">
          <h2 id="delete-form-title" className={styles.formTitle}>{t.formTitle}</h2>
          <p className={styles.srOnly} role="status">{step === 'code' ? t.srCode : step === 'done' ? t.srDone : ''}</p>
          {isAuthenticated && (
            <>
              <p className={styles.text}>{t.signedIn}</p>
              <Link to="/account?tab=security" className={styles.linkBtn}>{t.goAccount}</Link>
            </>
          )}

          {!isAuthenticated && step === 'email' && (
            <form onSubmit={submitEmail} noValidate className={styles.form}>
              <p className={styles.text}>{t.askEmail}</p>
              <Input
                id="delete-email"
                name="email"
                type="email"
                label={t.emailLabel}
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
              <Button type="submit" variant="primary" fullWidth loading={busy}>{t.sendCode}</Button>
            </form>
          )}

          {!isAuthenticated && step === 'code' && (
            <form onSubmit={submitCode} noValidate className={styles.form}>
              <p className={styles.text}>{t.askCode}</p>
              <Input
                id="delete-code"
                name="code"
                label={t.codeLabel}
                value={code}
                onChange={(e) => setCode(normalizeDeletionCode(e.target.value))}
                autoComplete="one-time-code"
                inputMode="numeric"
                enterKeyHint="done"
                dir="ltr"
                error={fieldError}
                maxLength={6}
              />
              <Button type="submit" variant="danger" fullWidth loading={busy}>{t.confirm}</Button>
              <p className={styles.hint}>{t.codeHint}</p>
              <Button type="button" variant="tertiary" onClick={resend} disabled={busy || now < resendAt}>
                {now < resendAt ? t.resendIn(Math.ceil((resendAt - now) / 1000)) : t.resend}
              </Button>
              <Button type="button" variant="tertiary" onClick={() => { setStep('email'); setCode(''); setFieldError(''); }}>
                {t.changeEmail}
              </Button>
            </form>
          )}

          {!isAuthenticated && step === 'done' && (
            <div className={styles.done} role="status">
              <CheckCircle2 size={32} aria-hidden="true" className={styles.doneIcon} />
              <h2 className={styles.doneTitle}>{t.doneTitle}</h2>
              <p className={styles.text}>{t.doneText}</p>
              <Link to="/login" className={styles.linkBtn}>{t.login}</Link>
              <Link to="/" className={styles.linkBtn}>{t.home}</Link>
            </div>
          )}
        </section>
      </Page>
    </div>
  );
}
