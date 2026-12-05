import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, CreditCard, Sliders, Check, ShoppingBag, Landmark, FileText } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import AdminPushSection from '../../components/admin/AdminPushSection';
import EmailCard from '../../features/email/EmailCard';
import HostingCard from '../../features/hosting/HostingCard';
import { EMPTY_FORM, mergeApiSettings, validateBank, validateOps } from '../../features/settings/formDefaults';
import { validateLimits, limitsPayload, LIMIT_RULES } from '../../features/settings/settingsLogic';
import { fieldErrors } from '../../api/errorMapper';
import { StoreHoursCard, RetentionCard, ReviewerCard, TrustPointsCard } from '../../features/settings/SettingsExtraCards';
import AppUpdateCard from '../../features/settings/AppUpdateCard';
import PolicyValuesCard from './policyValues/PolicyValuesCard';
import { withSyncedDays } from './policyValues/policyValuesLogic';
import { useToast } from '../../context/ToastContext';
import { focusFirstFieldMessage } from '../../utils/formValidation';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Stepper from '../../components/admin/Stepper';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { Skeleton } from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import styles from './AdminSettingsPage.module.css';
import SetupChecklistBanner from '../../components/admin/SetupChecklistBanner';

export default function AdminSettingsPage() {
  const navigate = useNavigate();
  const { success, error: toastError, apiError, actionToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rawSettings, setRawSettings] = useState(null);
  const [confirmOrdersOff, setConfirmOrdersOff] = useState(false);
  const lastOrdersEnabled = useRef(null);

  // Form Data
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [validationErrors, setValidationErrors] = useState({});

  // Independent Saving States
  const [savingSection, setSavingSection] = useState({
    shop: false,
    policies: false,
    orders: false,
    bank: false,
    ops: false,
  });

  const [savedSection, setSavedSection] = useState({
    shop: false,
    policies: false,
    orders: false,
    bank: false,
    ops: false,
  });

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminApi.getSettings();
      if (res.data) {
        setRawSettings(res.data);
        lastOrdersEnabled.current = [true, 'true', 1, '1'].includes(res.data.orders_enabled);
        setFormData((prev) => mergeApiSettings(prev, res.data));
      }
    } catch (err) {
      setError(err.message || 'فشل في تحميل الإعدادات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setValidationErrors((prev) => (prev[name] ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== name)) : prev));
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  // 1. Save Shop Info Section
  const handleSaveShopInfo = async (e) => {
    e.preventDefault();
    try {
      setSavingSection((prev) => ({ ...prev, shop: true }));
      await adminApi.updateSettings({
        shop_name: formData.shop_name,
        shop_address: formData.shop_address,
        shop_phone: formData.shop_phone,
        shop_whatsapp: formData.shop_whatsapp,
        working_hours: formData.working_hours,
        shop_map_link: formData.shop_map_link,
        social_facebook: formData.social_facebook,
        social_instagram: formData.social_instagram,
        footer_text: formData.footer_text,
        delivery_notes: formData.delivery_notes,
      });
      setSavedSection((prev) => ({ ...prev, shop: true }));
      success('حُفظت معلومات المتجر والتواصل');
      setTimeout(() => setSavedSection((prev) => ({ ...prev, shop: false })), 4000);
    } catch (err) {
      apiError(err, 'فشل حفظ معلومات المتجر.');
    } finally {
      setSavingSection((prev) => ({ ...prev, shop: false }));
    }
  };

  // 1b. Save Store Policies Section
  const handleSavePolicies = async (e) => {
    e.preventDefault();
    try {
      setSavingSection((prev) => ({ ...prev, policies: true }));
      await adminApi.updateSettings({
        policy_inspection_title: formData.policy_inspection_title || '',
        policy_inspection: formData.inspection_note || formData.policy_inspection || '',
        policy_pickup: formData.policy_pickup || '',
        policy_return: formData.returns_note || formData.policy_return || '',
        inspection_note: formData.inspection_note || '',
        returns_note: formData.returns_note || '',
        extra_delivery_note: formData.extra_delivery_note || '',
      });
      setSavedSection((prev) => ({ ...prev, policies: true }));
      success('حُفظت نصوص الاستلام والسياسات');
      setTimeout(() => setSavedSection((prev) => ({ ...prev, policies: false })), 4000);
    } catch (err) {
      apiError(err, 'فشل حفظ سياسات المتجر.');
    } finally {
      setSavingSection((prev) => ({ ...prev, policies: false }));
    }
  };

  // 2. Save Bank Account Section
  const handleSaveBankInfo = async (e) => {
    e.preventDefault();
    const ve = validateBank(formData);
    setValidationErrors(ve);
    if (Object.keys(ve).length) { toastError('أكمل بيانات الحساب البنكي قبل الحفظ.'); window.setTimeout(() => focusFirstFieldMessage(), 60); return; }
    try {
      setSavingSection((prev) => ({ ...prev, bank: true }));
      await adminApi.updateSettings({
        bank_name: formData.bank_name,
        bank_account_name: formData.bank_account_name,
        bank_account_number: formData.bank_account_number,
      });
      setSavedSection((prev) => ({ ...prev, bank: true }));
      success('حُفظت بيانات حساب بنكك');
      setTimeout(() => setSavedSection((prev) => ({ ...prev, bank: false })), 4000);
    } catch (err) {
      apiError(err, 'فشل حفظ بيانات الحساب البنكي.');
    } finally {
      setSavingSection((prev) => ({ ...prev, bank: false }));
    }
  };

  // 3. Save Order-Taking Control
  const handleSaveOrdersControl = async (e, confirmed = false) => {
    e?.preventDefault();
    if (!formData.orders_enabled && !confirmed) { setConfirmOrdersOff(true); return; }
    setConfirmOrdersOff(false);
    try {
      setSavingSection((prev) => ({ ...prev, orders: true }));
      await adminApi.updateSettings({
        orders_enabled: formData.orders_enabled,
        orders_disabled_message: formData.orders_disabled_message,
      });
      setSavedSection((prev) => ({ ...prev, orders: true }));
      if (formData.orders_enabled !== lastOrdersEnabled.current && actionToast) {
        const prev = lastOrdersEnabled.current;
        actionToast(formData.orders_enabled ? 'فُعّل استقبال الطلبات.' : 'أُوقف استقبال الطلبات.', { label: 'تراجع', onClick: async () => {
          try { await adminApi.updateSettings({ orders_enabled: prev }); setFormData((p) => ({ ...p, orders_enabled: prev })); lastOrdersEnabled.current = prev; success('أُلغي التغيير.'); } catch (er) { apiError(er, 'تعذر التراجع.'); }
        } });
      } else {
        success('حُفظت حالة استقبال الطلبات');
      }
      lastOrdersEnabled.current = formData.orders_enabled;
      setTimeout(() => setSavedSection((prev) => ({ ...prev, orders: false })), 4000);
    } catch (err) {
      apiError(err, 'فشل حفظ حالة استقبال الطلبات.');
    } finally {
      setSavingSection((prev) => ({ ...prev, orders: false }));
    }
  };

  // 4. Save Operations & Pricing Section
  const handleSaveOpsInfo = async (e) => {
    e.preventDefault();
    const ve = validateOps(formData);
    const limitErrors = validateLimits(formData);
    setValidationErrors({ ...ve, ...limitErrors });
    if (Object.keys(limitErrors).length && !Object.keys(ve).length) { toastError('راجع حدود التشغيل الظاهرة بالأحمر.'); window.setTimeout(() => focusFirstFieldMessage(), 60); return; }
    if (Object.keys(ve).length) { toastError('لم تُحمَّل القيم الحالية. حدّث الصفحة ثم أعد المحاولة.'); return; }
    try {
      setSavingSection((prev) => ({ ...prev, ops: true }));
      await adminApi.updateSettings({
        lock_hours: Number(formData.lock_hours),
        app_discount_percent: Number(formData.app_discount_percent),
        price_rounding_step: Number(formData.price_rounding_step),
        low_stock_threshold: Number(formData.low_stock_threshold),
        ...limitsPayload(formData),
      });
      setSavedSection((prev) => ({ ...prev, ops: true }));
      success('حُفظت تفضيلات التشغيل والتسعير');
      setTimeout(() => setSavedSection((prev) => ({ ...prev, ops: false })), 4000);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setValidationErrors(fe); // server field errors show under their inputs
      apiError(err, 'فشل حفظ تفضيلات التشغيل.');
    } finally {
      setSavingSection((prev) => ({ ...prev, ops: false }));
    }
  };

  if (loading) {
    return (
      <Page className={styles.container}>
        <Skeleton height="36px" width="300px" />
        <div style={{ height: 16 }} />
        <Skeleton height="350px" borderRadius="var(--radius-lg)" />
      </Page>
    );
  }

  if (error) {
    return (
      <Page className={styles.container}>
        <ErrorState message={error} onRetry={fetchSettings} />
      </Page>
    );
  }

  return (
    <Page className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <h1 className={styles.title}>{adminAr.settings.title}</h1>
        <p className={styles.subtitle}>{adminAr.settings.subtitle}</p>
      </header>

      {/* Decorative Ribbon */}
      <div className={styles.titleDivider} aria-hidden="true" />

      <SetupChecklistBanner />

      {/* Section navigator: the page is ~3000px of forms; jump straight to a section. */}
      <nav className={styles.sectionNav} aria-label="أقسام الإعدادات">
        <a href="#settings-orders">استقبال الطلبات</a>
        <a href="#settings-store">بيانات المتجر</a>
        <a href="#settings-policies">نصوص الاستلام</a>
        <a href="#settings-bank">الحساب البنكي</a>
        <a href="#settings-ops">التشغيل والتسعير</a>
        <a href="#settings-hours">ساعات العمل</a>
        <a href="#settings-retention">الاحتفاظ بالبيانات</a>
        <a href="#settings-policy-values">بيانات السياسات</a>
        <a href="#settings-reviewer">حساب المراجعة</a>
        <a href="#settings-app-update">تحديث التطبيق</a>
        <a href="#settings-push">الإشعارات</a>
      </nav>

      <div className={styles.sectionsStack}>
        {/* Section 1: Order-Taking Control */}
        <form onSubmit={handleSaveOrdersControl} id="settings-orders" className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderTitle}>
              <ShoppingBag size={18} color="var(--color-primary)" />
              <h2 className={styles.cardTitle}>استقبال الطلبات في المتجر</h2>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.toggleRow}>
              <div className={styles.toggleLabel}>
                <span className={styles.toggleTitle}>
                  {formData.orders_enabled ? 'استقبال الطلبات مفعّل حالياً' : 'استقبال الطلبات متوقف مؤقتاً'}
                </span>
                <span className={styles.toggleDesc}>
                  عند الإيقاف، يظهر تنبيه للمتصفحين في المتجر ويُعطّل إتمام الطلب في سلة الشراء.
                </span>
              </div>
              <label className={styles.switch}>
                <input
                  type="checkbox"
                  name="orders_enabled"
                  checked={formData.orders_enabled}
                  onChange={handleChange}
                />
                <span className={styles.slider} />
              </label>
            </div>

            {!formData.orders_enabled && (
              <div className={styles.textareaField}>
                <label className={styles.fieldLabel} htmlFor="orders_disabled_message">
                  رسالة الإيقاف المؤقت (تظهر للعملاء في أعلى المتجر)
                </label>
                <textarea
                  id="orders_disabled_message"
                  name="orders_disabled_message"
                  className={styles.textarea}
                  rows={3}
                  value={formData.orders_disabled_message}
                  onChange={handleChange}
                  placeholder="استقبال الطلبات متوقف مؤقتاً. حاول لاحقاً أو اتصل بالمحل."
                  required
                />
              </div>
            )}
          </div>
          <div className={styles.cardFooter}>
            <div>
              {savedSection.orders && (
                <span className={styles.savedBadge}>
                  <Check size={14} />
                  <span>حُفظت الحالة</span>
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingSection.orders}
            >
              <Check size={14} />
              <span>حفظ حالة استقبال الطلبات</span>
            </Button>
          </div>
        </form>

        {/* Section 2: Store Information */}
        <form onSubmit={handleSaveShopInfo} id="settings-store" className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderTitle}>
              <Store size={18} color="var(--color-primary)" />
              <h2 className={styles.cardTitle}>{adminAr.settings.storeInfoSection}</h2>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.grid2}>
              <Input
                label={adminAr.settings.shopName}
                name="shop_name"
                value={formData.shop_name}
                onChange={handleChange}
                required
              />
              <Input
                label={adminAr.settings.workingHours}
                name="working_hours"
                value={formData.working_hours}
                onChange={handleChange}
                placeholder="مثال: من السبت إلى الخميس، من 9:00 ص إلى 9:00 م"
                required
              />
            </div>

            <div className={styles.grid2}>
              <Input
                label={adminAr.settings.shopAddress}
                name="shop_address"
                value={formData.shop_address}
                onChange={handleChange}
                placeholder="اسم المبنى، الحي، المدينة"
                required
              />
              <Input
                label="رابط الموقع الجغرافي (خرائط Google)"
                name="shop_map_link"
                value={formData.shop_map_link || ''}
                onChange={handleChange}
                placeholder="https://maps.app.goo.gl/..."
                dir="ltr"
              />
            </div>

            <div className={styles.grid2}>
              <Input
                label={adminAr.settings.shopPhone}
                name="shop_phone"
                value={formData.shop_phone}
                onChange={handleChange}
                type="tel"
                dir="ltr"
                required
              />
              <Input
                label={adminAr.settings.shopWhatsapp}
                name="shop_whatsapp"
                value={formData.shop_whatsapp}
                onChange={handleChange}
                type="tel"
                dir="ltr"
                required
              />
            </div>

            <div className={styles.grid2}>
              <Input
                label="صفحة فيسبوك"
                name="social_facebook"
                value={formData.social_facebook || ''}
                onChange={handleChange}
                placeholder="https://facebook.com/..."
                dir="ltr"
              />
              <Input
                label="حساب إنستغرام"
                name="social_instagram"
                value={formData.social_instagram || ''}
                onChange={handleChange}
                placeholder="https://instagram.com/..."
                dir="ltr"
              />
            </div>

            <div className={styles.textareaField}>
              <label className={styles.fieldLabel} htmlFor="delivery_notes">
                ملاحظات ومناطق التوصيل الافتراضية
              </label>
              <textarea
                id="delivery_notes"
                name="delivery_notes"
                className={styles.textarea}
                rows={2}
                value={formData.delivery_notes || ''}
                onChange={handleChange}
                placeholder="مثال: التوصيل متاح إلى المناطق المفعّلة في مناطق التوصيل."
              />
            </div>

            <div className={styles.textareaField}>
              <label className={styles.fieldLabel} htmlFor="footer_text">
                نص التذييل الإضافي في واجهة المتجر
              </label>
              <textarea
                id="footer_text"
                name="footer_text"
                className={styles.textarea}
                rows={2}
                value={formData.footer_text || ''}
                onChange={handleChange}
                placeholder="مثال: ويكس تكنولوجي، حواسيب وهواتف وملحقات."
              />
            </div>
          </div>
          <div className={styles.cardFooter}>
            <div>
              {savedSection.shop && (
                <span className={styles.savedBadge}>
                  <Check size={14} />
                  <span>حُفظت التعديلات</span>
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingSection.shop}
            >
              <Check size={14} />
              <span>حفظ بيانات المتجر</span>
            </Button>
          </div>
        </form>

        {/* Section 2b: Store Policies & Delivery Notes */}
        <form onSubmit={handleSavePolicies} id="settings-policies" className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderTitle}>
              <FileText size={18} color="var(--color-primary)" />
              <h2 className={styles.cardTitle}>نصوص الاستلام والسياسات (ملاحظات اختيارية)</h2>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.textareaField}>
              <label className={styles.fieldLabel} htmlFor="extra_delivery_note">
                ملاحظة التوصيل (اختياري، تظهر في صفحة المنتج والطلب)
              </label>
              <textarea
                id="extra_delivery_note"
                name="extra_delivery_note"
                className={styles.textarea}
                rows={2}
                value={formData.extra_delivery_note || ''}
                onChange={handleChange}
                placeholder="مثال: التوصيل متاح داخل ولاية الخرطوم والولايات المحددة."
              />
            </div>

            <div className={styles.textareaField}>
              <label className={styles.fieldLabel} htmlFor="inspection_note">
                ملاحظة المعاينة عند الاستلام (اختياري)
              </label>
              <textarea
                id="inspection_note"
                name="inspection_note"
                className={styles.textarea}
                rows={2}
                value={formData.inspection_note || ''}
                onChange={handleChange}
                placeholder="مثال: يعاين العميل الجهاز بنفسه عند الاستلام في المتجر..."
              />
            </div>

            <div className={styles.textareaField}>
              <label className={styles.fieldLabel} htmlFor="returns_note">
                ملاحظة سياسة الاستلام (اختياري، نص حر دون مدة بالأيام)
              </label>
              <textarea
                id="returns_note"
                name="returns_note"
                className={styles.textarea}
                rows={2}
                value={formData.returns_note || ''}
                onChange={handleChange}
                placeholder="مثال: عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ، ولا إرجاع بعد الاستلام."
              />
            </div>
          </div>
          <div className={styles.cardFooter}>
            <div>
              {savedSection.policies && (
                <span className={styles.savedBadge}>
                  <Check size={14} />
                  <span>حُفظت السياسات</span>
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingSection.policies}
            >
              <Check size={14} />
              <span>حفظ سياسات المتجر</span>
            </Button>
          </div>
        </form>

        {/* Section 3: Bank Account for Bankak */}
        <form onSubmit={handleSaveBankInfo} id="settings-bank" className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderTitle}>
              <CreditCard size={18} color="var(--color-primary)" />
              <h2 className={styles.cardTitle}>{adminAr.settings.bankSection}</h2>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.calloutCard} style={{ marginBottom: 'var(--space-3)' }}>
              <div className={styles.calloutText}>
                <span className={styles.calloutTitle}>حسابات الدفع والتحويل المتعددة</span>
                <span className={styles.calloutDesc}>
                  لإضافة بنوك متعددة وترتيبها وتفعيلها أو إيقافها للعملاء، تفضل بزيارة شاشة حسابات الدفع.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/admin/payment-accounts')}
              >
                <Landmark size={14} />
                <span>إدارة حسابات الدفع</span>
              </Button>
            </div>

            <div className={styles.grid3}>
              <Input
                label="اسم البنك / التطبيق"
                name="bank_name"
                value={formData.bank_name}
                onChange={handleChange}
                required
              error={validationErrors.bank_name}
                />
              <Input
                label={adminAr.settings.bankAccountName}
                name="bank_account_name"
                value={formData.bank_account_name}
                onChange={handleChange}
                required
              error={validationErrors.bank_account_name}
                />
              <Input
                label={adminAr.settings.bankAccountNumber}
                name="bank_account_number"
                value={formData.bank_account_number}
                onChange={handleChange}
                dir="ltr"
                required
              error={validationErrors.bank_account_number}
                />
            </div>
          </div>
          <div className={styles.cardFooter}>
            <div>
              {savedSection.bank && (
                <span className={styles.savedBadge}>
                  <Check size={14} />
                  <span>حُفظت التعديلات</span>
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingSection.bank}
            >
              <Check size={14} />
              <span>حفظ بيانات بنكك</span>
            </Button>
          </div>
        </form>

        {/* Section 4: Operations, Price Lock & Discounts */}
        <form onSubmit={handleSaveOpsInfo} id="settings-ops" className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderTitle}>
              <Sliders size={18} color="var(--color-primary)" />
              <h2 className={styles.cardTitle}>تفضيلات التشغيل والتسعير</h2>
            </div>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.grid2}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-slate-700)' }}>
                  {adminAr.settings.priceLockHours}
                </label>
                <Stepper
                  value={Number(formData.lock_hours)}
                  min={1}
                  max={24}
                  onChange={(val) => setFormData((prev) => ({ ...prev, lock_hours: val }))}
                  ariaLabel="تعديل ساعات تثبيت السعر"
                />
                <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>
                  المهلة الافتراضية لتحويل بنكك ورفع الإشعار
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-slate-700)' }}>
                  {adminAr.settings.appDiscountPercent}
                </label>
                <Stepper
                  value={Number(formData.app_discount_percent)}
                  min={0}
                  max={50}
                  onChange={(val) => setFormData((prev) => ({ ...prev, app_discount_percent: val }))}
                  ariaLabel="تعديل نسبة خصم المتجر"
                />
                <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>
                  خصم تلقائي يطبق على سلة الطلب في المتجر (افتراضي 3%)
                </span>
              </div>
            </div>

            <div className={styles.grid2}>
              <Input
                label={adminAr.settings.roundingStep}
                name="price_rounding_step"
                type="number"
                inputMode="numeric"
                value={formData.price_rounding_step}
                onChange={handleChange}
                dir="ltr"
                min="1"
                max="100000"
                step="1"
                error={validationErrors.price_rounding_step}
                helperText={`يُقرَّب السعر النهائي للعميل إلى أقرب ${Number(formData.price_rounding_step) > 0 ? Number(formData.price_rounding_step).toLocaleString('en-US') : '5,000'} ج.س`}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-slate-700)' }}>
                  حد التنبيه للمخزون المنخفض
                </label>
                <Stepper
                  value={Number(formData.low_stock_threshold)}
                  min={1}
                  max={10}
                  onChange={(val) => setFormData((prev) => ({ ...prev, low_stock_threshold: val }))}
                  ariaLabel="تعديل حد المخزون المنخفض"
                />
                <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>
                  إظهار تنبيه عند وصول كمية الجهاز إلى هذا الحد أو أقل
                </span>
              </div>
            </div>

            <div className={styles.grid2}>
              <Input
                label={LIMIT_RULES.review_sla_hours.label}
                name="review_sla_hours"
                type="number"
                inputMode="numeric"
                value={formData.review_sla_hours}
                onChange={handleChange}
                dir="ltr"
                min={LIMIT_RULES.review_sla_hours.min}
                max={LIMIT_RULES.review_sla_hours.max}
                error={validationErrors.review_sla_hours}
                helperText="بعدها يظهر الطلب في «مراجعات تجاوزت المهلة» (1 إلى 720)"
              />
              <Input
                label={LIMIT_RULES.max_open_orders.label}
                name="max_open_orders"
                type="number"
                inputMode="numeric"
                value={formData.max_open_orders}
                onChange={handleChange}
                dir="ltr"
                min={LIMIT_RULES.max_open_orders.min}
                max={LIMIT_RULES.max_open_orders.max}
                error={validationErrors.max_open_orders}
                helperText="لا يستطيع العميل إنشاء طلب جديد فوق هذا العدد (1 إلى 50)"
              />
            </div>
          </div>
          <div className={styles.cardFooter}>
            <div>
              {savedSection.ops && (
                <span className={styles.savedBadge}>
                  <Check size={14} />
                  <span>حُفظت التعديلات</span>
                </span>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingSection.ops}
            >
              <Check size={14} />
              <span>حفظ تفضيلات التشغيل</span>
            </Button>
          </div>
        </form>
      </div>

      <div className={styles.anchorTarget}>
        <TrustPointsCard settings={rawSettings} onSaved={(patch) => setRawSettings((p) => ({ ...p, ...patch }))} />
        <StoreHoursCard settings={rawSettings} onSaved={(patch) => setRawSettings((p) => ({ ...p, ...patch }))} />
      </div>

      <div className={styles.anchorTarget}>
        <RetentionCard settings={rawSettings} onSaved={(patch) => setRawSettings((p) => withSyncedDays(p, patch))} />
      </div>

      <div className={styles.anchorTarget}>
        <PolicyValuesCard settings={rawSettings} onSaved={(patch) => setRawSettings((p) => withSyncedDays(p, patch))} />
      </div>

      <div className={styles.anchorTarget}>
        <ReviewerCard
          settings={rawSettings}
          onSaved={(patch) => setRawSettings((p) => ({
            ...p,
            ...patch,
            reviewer_account: patch.reviewer_account
              ? { enabled: patch.reviewer_account.enabled, email: patch.reviewer_account.email, code_set: Boolean(patch.reviewer_account.code) || Boolean(p?.reviewer_account?.code_set) }
              : p?.reviewer_account,
          }))}
        />
      </div>

      <div className={styles.anchorTarget}>
        <AppUpdateCard settings={rawSettings} onSaved={(patch) => setRawSettings((p) => ({ ...p, ...patch }))} />
      </div>

      <div id="settings-push" className={styles.anchorTarget}>
        <AdminPushSection />
      </div>

      <div className={styles.anchorTarget}>
        <EmailCard />
      </div>

      <div className={styles.anchorTarget}>
        <HostingCard />
      </div>
      <ConfirmDialog
        isOpen={confirmOrdersOff}
        onClose={() => setConfirmOrdersOff(false)}
        onConfirm={() => handleSaveOrdersControl(null, true)}
        title="إيقاف استقبال الطلبات"
        message="سيتعذر على العملاء إتمام طلباتهم حتى تعيد التفعيل. الطلبات الحالية لا تتأثر. يمكنك التراجع بعد الحفظ."
        confirmText="إيقاف الاستقبال"
        variant="danger"
      />
    </Page>
  );
}
