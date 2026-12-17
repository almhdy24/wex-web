import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Store, Truck, Check } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { productsApi } from '../../api/products';
import { shopApi } from '../../api/shop';
import { ordersApi } from '../../api/orders';
import { formatSdg, normalizeSudanPhone, toAsciiDigits } from '../../utils/formatters';
import { normalizeShopInfo, appDiscountPercent, appDiscountAmount } from '../../utils/shopSettings';
import AppBar from '../../components/common/AppBar';
import Button from '../../components/common/Button';
import Money from '../../components/common/Money';
import { authApi } from '../../api/auth';
import Page from '../../components/common/Page';
import Skeleton from '../../components/common/Skeleton';
import StickyBar from '../../components/common/StickyBar';
import AuthSheet from '../../components/auth/AuthSheet';
import CheckoutSummary from '../../components/store/CheckoutSummary';
import { swrCache } from '../../utils/swrCache';
import { checkoutIdempotency as idempotency, cartSignature } from '../../utils/idempotency';
import { copyText } from '../../utils/apiToast';
import { t as copy } from '../../utils/strings';
import { loadDraft, saveDraft, clearDraft, NOTES_MAX } from '../../utils/checkoutDraft';
import { validateContact, validateDelivery, maxReachableStep } from '../../utils/checkoutValidation';
import { classifyCheckoutError, couponErrorMessage, firstErrorField, maintenanceState } from '../../utils/checkoutErrors';
import { useAppConfig, flagOn } from '../../hooks/useAppConfig';
import styles from './CheckoutPage.module.css';

const SAVED_PHONE_KEY = 'wex_saved_contact_phone';
const LEGACY_ADDRESS_KEY = 'wex_checkout_draft';
const STEPS = [
  { n: 1, label: 'رقم التواصل', action: 'متابعة إلى الاستلام' },
  { n: 2, label: 'الاستلام', action: 'متابعة إلى الدفع' },
  { n: 3, label: 'الدفع', action: 'تأكيد الطلب' },
];

const PHONE_TTL_MS = 90 * 24 * 3600 * 1000;

/** Saved phone: {phone, at}, forgotten after 90 days and on sign-out. Plain legacy strings are dropped. */
function readSavedPhone() {
  try {
    const raw = localStorage.getItem(SAVED_PHONE_KEY);
    if (!raw) return '';
    const v = JSON.parse(raw);
    if (v && typeof v.phone === 'string' && Date.now() - Number(v.at) < PHONE_TTL_MS) return v.phone;
    localStorage.removeItem(SAVED_PHONE_KEY);
  } catch {
    try { localStorage.removeItem(SAVED_PHONE_KEY); } catch { /* storage unavailable */ }
  }
  return '';
}

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function initialDraft(user) {
  const draft = loadDraft();
  if (!draft.phone) draft.phone = readSavedPhone() || user?.phone || '';
  if (!draft.address && !draft.zoneId) {
    try {
      const legacy = JSON.parse(readLocal(LEGACY_ADDRESS_KEY) || '{}');
      if (typeof legacy.deliveryAddress === 'string') draft.address = legacy.deliveryAddress.slice(0, 500);
      if (legacy.selectedZoneId) draft.zoneId = String(legacy.selectedZoneId);
    } catch {
      // saved address unavailable
    }
  }
  return draft;
}

function FieldError({ id, children }) {
  return children ? <span id={id} role="alert" className={styles.fieldError}>{children}</span> : null;
}

export default function CheckoutPage({ initialShippingZones = null, initialShopInfo = null } = {}) {
  const { items, clearCart, estimatedSubtotalSdg, applyQuotedPrices } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { success } = useToast();
  const [refCopied, setRefCopied] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { config, loaded } = useAppConfig();

  const [draft, setDraft] = useState(() => initialDraft(user));
  const { orderType, zoneId, address, phone, notes } = draft;
  const patch = useCallback((p) => setDraft((d) => ({ ...d, ...p })), []);

  const cachedZones = swrCache.get('shipping_zones');
  const cachedShop = swrCache.get('shop_info');
  const [zones, setZones] = useState(() => ({
    status: initialShippingZones || cachedZones?.data ? 'ready' : 'loading',
    list: initialShippingZones || cachedZones?.data || [],
  }));
  const [shopInfo, setShopInfo] = useState(() => (initialShopInfo ? normalizeShopInfo(initialShopInfo) : cachedShop?.data ? normalizeShopInfo(cachedShop.data) : null));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [focusReq, setFocusReq] = useState(null);
  const [reloadZones, setReloadZones] = useState(0);

  // Coupon
  const [couponInput, setCouponInput] = useState(draft.couponCode);
  const [appliedCode, setAppliedCode] = useState(draft.couponCode || null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');

  // Server quote (authoritative totals)
  const [quote, setQuote] = useState({ loading: false, data: null, key: '', failed: false, failedKey: '', failedAttempt: 0 });
  const [quoteAttempt, setQuoteAttempt] = useState(0);

  // A different account (or none) never inherits the previous attempt's key or blocked state.
  const userIdRef = useRef(user?.id ?? null);
  useEffect(() => {
    if (userIdRef.current !== (user?.id ?? null)) {
      userIdRef.current = user?.id ?? null;
      idempotency.reset();
    }
  }, [user?.id]);

  const afterAuthRef = useRef(false);
  const submittingRef = useRef(false);
  const successRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const cartSig = cartSignature(items);

  // Step comes from the URL so the browser Back button walks the steps; clamped by validation.
  const reachable = maxReachableStep(draft);
  const stepParam = Math.trunc(Number(searchParams.get('step'))) || 1;
  const step = Math.min(Math.max(stepParam, 1), reachable);
  const goToStep = useCallback((n, replace = false) => {
    setSearchParams(n === 1 ? {} : { step: String(n) }, { replace });
  }, [setSearchParams]);
  // A known valid phone (account or the last order) skips the contact step once; a small row on step 2 edits it.
  const phoneKnown = Boolean(phone) && phone === (readSavedPhone() || user?.phone || '') && Object.keys(validateContact({ phone, notes: '' })).length === 0;
  const skipDone = useRef(false);
  useEffect(() => {
    if (skipDone.current) return;
    skipDone.current = true;
    if (phoneKnown && !searchParams.get('step')) goToStep(2, true);
  }, [phoneKnown, searchParams, goToStep]);
  const [notesOpen, setNotesOpen] = useState(() => Boolean(draft.notes));

  // Draft survives back navigation and reloads of the tab (sessionStorage, cleared on success).
  useEffect(() => {
    const t = setTimeout(() => saveDraft({ ...draft, step, couponCode: appliedCode || '' }), 400);
    return () => clearTimeout(t);
  }, [draft, step, appliedCode]);

  // Zones (a retry refetches only these)
  useEffect(() => {
    if (initialShippingZones !== null) return undefined;
    const controller = new AbortController();
    let alive = true;
    productsApi.getShippingZones({ signal: controller.signal })
      .then((res) => {
        if (!alive) return;
        const list = res?.data || [];
        swrCache.set('shipping_zones', list);
        setZones({ status: 'ready', list });
      })
      .catch((err) => { if (alive && err?.name !== 'AbortError') setZones((z) => ({ ...z, status: 'error' })); });
    return () => { alive = false; controller.abort(); };
  }, [initialShippingZones, reloadZones]);

  // Shop details (pickup address, orders switch)
  useEffect(() => {
    if (initialShopInfo !== null) return undefined;
    const controller = new AbortController();
    let alive = true;
    shopApi.getShop({ signal: controller.signal })
      .then((res) => {
        if (!alive || !res?.data) return;
        const info = normalizeShopInfo(res.data);
        swrCache.set('shop_info', info);
        setShopInfo(info);
      })
      .catch(() => {});
    return () => { alive = false; controller.abort(); };
  }, [initialShopInfo]);

  useEffect(() => {
    if (user?.phone && !draft.phone) patch({ phone: user.phone });
  }, [user?.phone, draft.phone, patch]);

  // Empty cart: back to the cart (not while the order is being created or just created).
  useEffect(() => {
    if (items.length === 0 && !submitting && !successRef.current) navigate('/cart', { replace: true });
  }, [items, navigate, submitting]);

  // Quote: only when the cart, method, zone or coupon changed (gentle on the API).
  const quoteZone = orderType === 'delivery' ? zoneId : '';
  const quoteKey = `${cartSig}|${orderType}|${quoteZone}|${appliedCode || ''}`;
  useEffect(() => {
    if (itemsRef.current.length === 0 || (quote.key === quoteKey && quote.failed === false)) return undefined;
    if (quote.failed && quote.failedKey === quoteKey && quoteAttempt === quote.failedAttempt) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setQuote((q) => ({ ...q, loading: true }));
      ordersApi.quote({ items: itemsRef.current, orderType, zoneId: quoteZone, couponCode: appliedCode }, { signal: controller.signal })
        .then((res) => {
          if (controller.signal.aborted) return;
          const data = res?.data || null;
          if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.total_sdg)) throw new Error('Invalid quote');
          if (appliedCode && !data.coupon?.valid) {
            setAppliedCode(null);
            setCouponError(data?.coupon?.message || 'رمز الخصم غير صالح');
            setQuote({ loading: false, data: null, key: '', failed: false });
            return;
          }
          setQuote({ loading: false, data, key: quoteKey, failed: false });
        })
        .catch((err) => {
          if (controller.signal.aborted || err?.name === 'AbortError') return;
          // Not marked done: the totals below are an estimate and the customer can retry.
          setQuote({ loading: false, data: null, key: '', failed: true, failedKey: quoteKey, failedAttempt: quoteAttempt });
        });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [quoteKey, quote.key, quote.failed, quote.failedKey, quote.failedAttempt, quoteAttempt, orderType, quoteZone, appliedCode]);

  useEffect(() => {
    if (quote.key === quoteKey) applyQuotedPrices?.(quote.data?.items);
  }, [quote.key, quoteKey, quote.data, applyQuotedPrices]);

  // Totals: server quote when available, otherwise a labelled estimate.
  const selectedZone = zones.list.find((z) => String(z.id) === String(zoneId));
  const totals = useMemo(() => {
    const q = quote.data;
    if (q && quote.key === quoteKey) {
      return {
        subtotal: q.subtotal_sdg, appDiscount: q.discount_sdg, appDiscountPercent: q.discount_percent,
        couponDiscount: q.coupon_discount_sdg || 0, couponCode: appliedCode, fee: q.delivery_fee_sdg, total: q.total_sdg, exact: true,
      };
    }
    const discount = appDiscountAmount(estimatedSubtotalSdg, shopInfo);
    const fee = orderType === 'delivery' ? Number(selectedZone?.delivery_fee_sdg || selectedZone?.fee_sdg || 0) : 0;
    return {
      subtotal: estimatedSubtotalSdg, appDiscount: discount, appDiscountPercent: appDiscountPercent(shopInfo),
      couponDiscount: 0, couponCode: appliedCode, fee, total: Math.max(0, estimatedSubtotalSdg - discount + fee), exact: false,
    };
  }, [quote, quoteKey, appliedCode, estimatedSubtotalSdg, shopInfo, orderType, selectedZone]);
  const quoteFailed = quote.failed && quote.failedKey === quoteKey && quoteAttempt === quote.failedAttempt;
  const waitingForPrice = !totals.exact && !quoteFailed;
  const zoneMissing = orderType === 'delivery' && !selectedZone;
  const unavailable = quote.data?.items?.some((l) => l.available === false) && quote.key === quoteKey;

  // The period comes from the server only (app-config or the shop payload); unknown means no number is shown.
  const lockHours = loaded ? config.price_lock_hours : (initialShopInfo?.lock_hours || initialShopInfo?.price_lock_hours || null);
  const maintenance = maintenanceState(config);
  const ordersOff = shopInfo?.orders_enabled === false;
  const blocked = maintenance.enabled || ordersOff;

  // A new step: scroll to it and move focus to its heading (keyboard and screen reader users start there).
  const prevStepRef = useRef(step);
  useEffect(() => {
    if (prevStepRef.current === step) return;
    prevStepRef.current = step;
    const h = document.getElementById('checkout-step-heading');
    if (h) {
      h.focus({ preventScroll: true });
      h.scrollIntoView?.({ block: 'start' });
    }
  }, [step]);

  // Focus the first invalid control once its step is on screen.
  useEffect(() => {
    if (!focusReq) return undefined;
    const t = setTimeout(() => document.getElementById(focusReq.id)?.focus(), 30);
    return () => clearTimeout(t);
  }, [focusReq]);

  const showErrors = (errs, fromStep) => {
    setErrors(errs);
    const first = firstErrorField(errs);
    if (!first) return;
    if (first.step !== 3 && first.step !== step) goToStep(first.step, true);
    else if (first.step === 3 && fromStep !== 3) goToStep(3, true);
    setFocusReq({ id: first.id, n: Date.now() });
  };

  const handlePhoneBlur = () => setErrors((prev) => {
    const next = { ...prev };
    const e = validateContact({ phone, notes });
    if (e.contact_phone) next.contact_phone = e.contact_phone; else delete next.contact_phone;
    return next;
  });

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code || couponBusy || submittingRef.current) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const args = { items: itemsRef.current, orderType, zoneId: quoteZone };
      const res = isAuthenticated
        ? await ordersApi.validateCoupon({ code, ...args })
        : await ordersApi.quote({ ...args, couponCode: code });
      const data = res?.data || null;
      if (!data?.coupon?.valid) {
        setCouponError(data?.coupon?.message || 'رمز الخصم غير صالح');
        return;
      }
      setCouponInput(code);
      setAppliedCode(code);
      if (data && data.total_sdg != null) {
        setQuote({ loading: false, data, key: `${cartSig}|${orderType}|${quoteZone}|${code}`, failed: false });
      }
    } catch (err) {
      setCouponError(couponErrorMessage(err));
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCode(null);
    setCouponInput('');
    setCouponError('');
  };

  const validateStep = (n) => (n === 1 ? validateContact({ phone, notes }) : n === 2 ? validateDelivery(draft) : {});

  const handleSubmitStep = (e) => {
    e.preventDefault();
    if (step < 3) {
      const errs = validateStep(step);
      if (Object.keys(errs).length > 0) { showErrors(errs, step); return; }
      setErrors({});
      goToStep(step + 1);
      return;
    }
    confirmOrder();
  };

  const confirmOrder = () => {
    if (submittingRef.current || blocked || unavailable || waitingForPrice || couponBusy || (quoteFailed && appliedCode)) return;
    if (zoneMissing) {
      showErrors({ shipping_zone_id: 'اختر منطقة توصيل متاحة.' }, 3);
      return;
    }
    const errs = { ...validateContact({ phone, notes }), ...validateDelivery(draft) };
    if (Object.keys(errs).length > 0) { showErrors(errs, 3); return; }
    if (!isAuthenticated) { setAuthOpen(true); return; }
    executeOrderCreation();
  };

  // After signing in, the normal confirm path runs again (validation, maintenance and double-submit checks).
  useEffect(() => {
    if (isAuthenticated && afterAuthRef.current) {
      afterAuthRef.current = false;
      confirmOrder();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const executeOrderCreation = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const cleanPhone = normalizeSudanPhone(phone);
    const payload = {
      order_type: orderType,
      contact_phone: cleanPhone,
      customer_notes: notes.trim() || undefined,
      items: items.map((i) => ({ product_id: i.id, quantity: i.quantity })),
    };
    if (appliedCode) payload.coupon_code = appliedCode;
    if (orderType === 'delivery') {
      payload.shipping_zone_id = Number(zoneId);
      payload.delivery_address = address.trim();
    }

    const sig = cartSig;
    const attempt = idempotency.begin(payload, sig);
    if (attempt.blocked) {
      setSubmitError(classifyCheckoutError({ code: 'IDEMPOTENCY_KEY_REUSED', status: 409 }));
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    try {
      const res = await ordersApi.createOrder(payload, { idempotencyKey: attempt.key });
      const number = res?.data?.order_number || res?.data?.id;
      idempotency.reportSuccess();
      successRef.current = true;
      if (isAuthenticated) { try { localStorage.setItem(SAVED_PHONE_KEY, JSON.stringify({ phone: cleanPhone, at: Date.now() })); } catch { /* storage unavailable */ } }
      // remember the phone on the account when it has none yet (next checkout starts at the delivery step); silent
      if (isAuthenticated && !user?.phone) authApi.updateMe({ phone: cleanPhone }).catch(() => {});
      clearDraft();
      clearCart();
      success('أُنشئ الطلب. ارفع إشعار التحويل لإتمامه.');
      navigate(`/orders/${number}`, { replace: true, state: { justCreated: true } });
    } catch (err) {
      idempotency.reportError(err, sig);
      const c = classifyCheckoutError(err);
      setSubmitError(c);
      if (c.fields.coupon_code) {
        setCouponError(c.fields.coupon_code);
        setAppliedCode(null);
      }
      const fieldErrs = Object.fromEntries(Object.entries(c.fields).filter(([k]) => k !== 'orders'));
      if (Object.keys(fieldErrs).length > 0) showErrors(fieldErrs, 3);
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const disabledReason = step === 3 && !submitting
    ? (blocked ? 'تأكيد الطلب متوقف الآن، راجع الرسالة أعلاه.'
      : unavailable ? 'راجع السلة: بعض الأجهزة غير متوفرة.'
      : couponBusy ? 'جارٍ التحقق من رمز الخصم…'
      : quoteFailed && appliedCode ? 'أعد التحقق من السعر أو أزل رمز الخصم.'
      : waitingForPrice ? 'جارٍ التحقق من الإجمالي…' : '')
    : '';
  const zoneLabel = (z) => z.zone_name || z.name || z.state_name_ar || 'منطقة التوصيل';
  const zoneFee = (z) => Number(z.delivery_fee_sdg || z.fee_sdg || 0);
  const stepTitle = STEPS.find((s) => s.n === step)?.label;

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" overlap={36} title="تأكيد الطلب" showBack backTo="/cart" showCart={false} />

      <Page className={styles.container}>
        <nav aria-label="خطوات تأكيد الطلب" className={styles.progress}>
          <ol className={styles.steps}>
            {STEPS.map((s) => (
              <li
                key={s.n}
                className={`${styles.stepItem} ${s.n === step ? styles.stepActive : ''} ${s.n < step ? styles.stepDone : ''}`}
                aria-current={s.n === step ? 'step' : undefined}
              >
                {s.n < step ? (
                  // a finished step: tap to go back and change it
                  <button type="button" className={styles.stepBack} onClick={() => goToStep(s.n)} disabled={submitting} aria-label={`الرجوع إلى خطوة ${s.label}`}>
                    <span className={styles.stepNum} aria-hidden="true"><Check size={14} /></span>
                    <span className={styles.stepLabel}>{s.label}</span>
                  </button>
                ) : (
                  <>
                    <span className={styles.stepNum} aria-hidden="true">{s.n}</span>
                    <span className={styles.stepLabel}>{s.label}</span>
                  </>
                )}
              </li>
            ))}
          </ol>
          <p className={styles.stepSr} role="status">الخطوة {step} من 3: {stepTitle}</p>
        </nav>

        {blocked && (
          <div className={styles.banner} role="alert">
            <p>{maintenance.enabled ? maintenance.message : (shopInfo?.orders_disabled_message || 'استقبال الطلبات متوقف مؤقتًا. أعد المحاولة لاحقًا أو اتصل بالمحل.')}</p>
          </div>
        )}

        <div className={styles.layout}>
          <form id="checkout-step-form" className={styles.formCol} onSubmit={handleSubmitStep} noValidate>
            {step === 1 && (
              <section className={styles.sectionCard} aria-labelledby="checkout-step-heading">
                <h2 id="checkout-step-heading" tabIndex={-1} className={styles.sectionHeading}>التواصل</h2>
                {isAuthenticated ? (
                  <p className={styles.accountLine} dir="auto">{user?.name || 'حسابك'}{user?.email ? <> · <bdi dir="ltr">{user.email}</bdi></> : null}</p>
                ) : (
                  <p className={styles.fieldHelper}>يُطلب تسجيل الدخول عند تأكيد الطلب. ما تكتبه هنا يبقى محفوظًا.</p>
                )}
                <div className={styles.fieldGroup}>
                  <label htmlFor="checkout-phone-input" className={styles.fieldLabel}>رقم الهاتف</label>
                  <input
                    id="checkout-phone-input"
                    name="tel"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    value={phone}
                    onChange={(e) => {
                      const v = toAsciiDigits(e.target.value);
                      patch({ phone: v });
                      if (errors.contact_phone && !validateContact({ phone: v, notes: '' }).contact_phone) setErrors(({ contact_phone: _drop, ...rest }) => rest);
                    }}
                    onBlur={handlePhoneBlur}
                    aria-invalid={Boolean(errors.contact_phone)}
                    aria-describedby={errors.contact_phone ? 'checkout-phone-error checkout-phone-helper' : 'checkout-phone-helper'}
                    placeholder="09XXXXXXXX"
                    className={styles.input}
                    dir="ltr"
                  />
                  <span id="checkout-phone-helper" className={styles.fieldHelper}>يتواصل المتجر معك على هذا الرقم بشأن طلبك.</span>
                  <FieldError id="checkout-phone-error">{errors.contact_phone}</FieldError>
                </div>
                {notesOpen ? (
                <div className={styles.fieldGroup}>
                  <label htmlFor="checkout-notes-input" className={styles.fieldLabel}>ملاحظة على الطلب (اختياري)</label>
                  <textarea
                    id="checkout-notes-input"
                    name="notes"
                    rows={3}
                    maxLength={NOTES_MAX}
                    autoComplete="off"
                    enterKeyHint="enter"
                    autoFocus={!notes}
                    value={notes}
                    onChange={(e) => patch({ notes: e.target.value })}
                    aria-invalid={Boolean(errors.customer_notes)}
                    aria-describedby={[errors.customer_notes ? 'checkout-notes-error' : '', notes.length ? 'checkout-notes-count' : ''].filter(Boolean).join(' ') || undefined}
                    placeholder="أي تعليمات إضافية بخصوص الطلب"
                    className={styles.textarea}
                  />
                  {notes.length > 0 && <span id="checkout-notes-count" className={styles.fieldHelper} dir="ltr">{notes.length}/{NOTES_MAX}</span>}
                  <FieldError id="checkout-notes-error">{errors.customer_notes}</FieldError>
                </div>
                ) : (
                  <button type="button" className={styles.linkBtn} onClick={() => setNotesOpen(true)}>أضف ملاحظة</button>
                )}
              </section>
            )}

            {step === 2 && (
              <div className={styles.contactRow}>
                <span>رقم التواصل: <bdi dir="ltr">{normalizeSudanPhone(phone)}</bdi></span>
                <button type="button" className={styles.linkBtn} onClick={() => goToStep(1)}>تعديل</button>
              </div>
            )}
            {step === 2 && (
              <section className={styles.sectionCard} aria-labelledby="checkout-step-heading">
                <h2 id="checkout-step-heading" tabIndex={-1} className={styles.sectionHeading}>طريقة الاستلام</h2>
                <div className={styles.optionsRow} role="radiogroup" aria-labelledby="checkout-step-heading">
                  {[
                    { value: 'pickup', Icon: Store, title: 'الاستلام من المحل', sub: 'مجانًا', id: 'checkout-type-pickup' },
                    { value: 'delivery', Icon: Truck, title: 'التوصيل', sub: orderType === 'delivery' && selectedZone ? (zoneFee(selectedZone) === 0 ? 'مجانًا' : formatSdg(zoneFee(selectedZone))) : 'حسب المنطقة', id: 'checkout-type-delivery' },
                  ].map(({ value, Icon, title, sub, id }) => (
                    <label key={value} className={styles.optionCard}>
                      <input
                        id={id}
                        type="radio"
                        name="order_type"
                        value={value}
                        checked={orderType === value}
                        onChange={() => patch({ orderType: value })}
                        className={styles.optionInput}
                      />
                      <span className={styles.optionBody}>
                        <span className={styles.optionHeader}>
                          <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                          {orderType === value && <Check size={16} aria-hidden="true" className={styles.optionCheck} />}
                        </span>
                        <span className={styles.optionTitle}>{title}</span>
                        <span className={styles.optionSub}>{sub}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {orderType === 'pickup' && (
                  <div className={styles.pickupInfoCard}>
                    {shopInfo ? (
                      <>
                        <div className={styles.pickupInfoRow}><strong>العنوان:</strong><span>{shopInfo.address || 'اتصل بالمحل لمعرفة العنوان'}</span></div>
                        {shopInfo.business_hours && <div className={styles.pickupInfoRow}><strong>ساعات العمل:</strong><span>{shopInfo.business_hours}</span></div>}
                      </>
                    ) : (
                      <Skeleton height="40px" />
                    )}
                  </div>
                )}

                {orderType === 'delivery' && (
                  <div className={styles.deliveryFields}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="checkout-zone-select" className={styles.fieldLabel}>المنطقة</label>
                      {zones.status === 'loading' && <Skeleton height="48px" />}
                      {zones.status === 'error' && (
                        <div className={styles.inlineError} role="alert">
                          <span>تعذر تحميل مناطق التوصيل. أعد المحاولة.</span>
                          <Button variant="secondary" size="sm" onClick={() => { setZones((z) => ({ ...z, status: 'loading' })); setReloadZones((n) => n + 1); }}>إعادة المحاولة</Button>
                        </div>
                      )}
                      {zones.status === 'ready' && (
                        <select
                          id="checkout-zone-select"
                          name="zone"
                          value={zoneId}
                          onChange={(e) => patch({ zoneId: e.target.value })}
                          aria-invalid={Boolean(errors.shipping_zone_id)}
                          aria-describedby={errors.shipping_zone_id ? 'checkout-zone-error' : undefined}
                          className={styles.select}
                        >
                          <option value="">{zones.list.length === 0 ? 'لا تتوفر مناطق توصيل حاليًا' : 'اختر المنطقة'}</option>
                          {zones.list.map((z) => (
                            <option key={z.id} value={z.id}>{zoneLabel(z)} - {zoneFee(z) === 0 ? 'مجانًا' : formatSdg(zoneFee(z))}</option>
                          ))}
                        </select>
                      )}
                      <FieldError id="checkout-zone-error">{errors.shipping_zone_id}</FieldError>
                    </div>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="checkout-address-input" className={styles.fieldLabel}>العنوان بالتفصيل</label>
                      <textarea
                        id="checkout-address-input"
                        name="address-line1"
                        rows={3}
                        autoComplete="address-line1"
                        enterKeyHint="next"
                        value={address}
                        onChange={(e) => patch({ address: e.target.value })}
                        aria-invalid={Boolean(errors.delivery_address)}
                        aria-describedby={errors.delivery_address ? 'checkout-address-error' : undefined}
                        placeholder="المدينة، الحي، الشارع أو معلم بارز"
                        className={styles.textarea}
                      />
                      <FieldError id="checkout-address-error">{errors.delivery_address}</FieldError>
                    </div>
                  </div>
                )}
              </section>
            )}

            {step === 3 && (
              <section className={styles.sectionCard} aria-labelledby="checkout-step-heading">
                <h2 id="checkout-step-heading" tabIndex={-1} className={styles.sectionHeading}>الدفع بالتحويل البنكي</h2>
                <ol className={styles.howList}>
                  <li>أكّد الطلب ليُثبَّت السعر.</li>
                  <li>تظهر حسابات التحويل في صفحة الطلب مباشرة، حوّل المبلغ المطلوب.</li>
                  <li>ارفع صورة إشعار التحويل من نفس الصفحة، ثم يراجعها المحل.</li>
                </ol>
                <dl className={styles.review}>
                  <div><dt>الهاتف</dt><dd dir="ltr">{normalizeSudanPhone(phone)}</dd></div>
                  <div><dt>الاستلام</dt><dd>{orderType === 'delivery' ? `التوصيل: ${selectedZone ? zoneLabel(selectedZone) : ''}` : 'الاستلام من المحل'}</dd></div>
                  {orderType === 'delivery' && <div><dt>العنوان</dt><dd dir="auto">{address}</dd></div>}
                  {notes.trim() && <div><dt>ملاحظات</dt><dd dir="auto">{notes}</dd></div>}
                </dl>
                <p className={styles.returnNote}>{copy('product.returnNote')}</p>
                {unavailable && (
                  <p className={styles.inlineError} role="alert">
                    بعض الأجهزة لم تعد متوفرة بالكمية المطلوبة. <Link to="/cart" className={styles.link}>راجع السلة</Link>
                  </p>
                )}
                {submitError && (
                  <div className={styles.submitError} role="alert">
                    <p>{submitError.message}</p>
                    {submitError.requestId && (
                      <p className={styles.fieldHelper}>
                        رقم المرجع: <bdi dir="ltr">{submitError.requestId}</bdi>{' '}
                        <button type="button" className={styles.linkBtn} onClick={async () => { if (await copyText(submitError.requestId)) setRefCopied(true); }}>
                          {refCopied ? 'نُسخ' : 'نسخ رقم المرجع'}
                        </button>
                      </p>
                    )}
                    {submitError.action === 'orders' && <Link to="/orders" className={styles.link}>الانتقال إلى طلباتي</Link>}
                    {submitError.action === 'cart' && <Link to="/cart" className={styles.link}>العودة إلى السلة</Link>}
                  </div>
                )}
              </section>
            )}
          </form>

          <aside className={styles.summaryAside} aria-label="ملخص الطلب">
            <CheckoutSummary
              items={items}
              totals={totals}
              loading={waitingForPrice}
              quoteFailed={quoteFailed}
              onRetryQuote={() => setQuoteAttempt((n) => n + 1)}
              deliveryChosen={orderType === 'delivery'}
              zoneMissing={zoneMissing}
              lockHours={lockHours}
              forceOpen={Boolean(couponError || (quoteFailed && appliedCode))}
              coupon={{
                value: couponInput, onChange: setCouponInput, onApply: applyCoupon, onRemove: removeCoupon,
                busy: couponBusy || submitting, error: couponError, applied: Boolean(appliedCode), enabled: flagOn(config, 'coupons'),
              }}
            />
          </aside>
        </div>

        {/* the ONE primary action: the step's action and the total, always visible (also while typing) */}
        <StickyBar>
          <div className={styles.barStack}>
          {disabledReason && <p id="checkout-disabled-reason" className={styles.reason}>{disabledReason}</p>}
          <div className={styles.actions}>
            <span className={styles.barTotal} aria-live="polite">
              <span className={styles.barTotalLabel}>{quoteFailed || zoneMissing ? 'الإجمالي التقديري' : 'الإجمالي'}</span>
              {waitingForPrice ? <span className={styles.barTotalPending}>…</span> : <Money value={totals.total} size="md" tone="primary" />}
            </span>
            <Button
              type="submit"
              form="checkout-step-form"
              variant="primary"
              loading={submitting}
              aria-busy={submitting}
              aria-describedby={disabledReason ? 'checkout-disabled-reason' : undefined}
              disabled={submitting || items.length === 0 || Boolean(disabledReason)}
              className={styles.primaryAction}
            >
              {submitting ? 'جارٍ إنشاء الطلب...' : STEPS[step - 1].action}
            </Button>
          </div>
          </div>
        </StickyBar>
      </Page>

      <AuthSheet isOpen={authOpen} onClose={() => setAuthOpen(false)} onSuccess={() => { setAuthOpen(false); afterAuthRef.current = true; }} />
    </div>
  );
}
