import DiscountLabel from '../../components/store/DiscountLabel';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, useOutletContext } from 'react-router-dom';
import {
  Copy,
  Check,
  Camera,
  Image as ImageIcon,
  Upload,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ZoomIn,
  MessageCircle,
  Share2,
  XCircle,
  SearchX,
} from 'lucide-react';
import { buildWhatsAppLink, orderHelpMessage } from '../../utils/shopSettings';
import { ordersApi } from '../../api/orders';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../context/ToastContext';
import PushPermissionSheet from '../../components/common/PushPermissionSheet';
import AppBar from '../../components/common/AppBar';
import BrandRibbons from '../../components/common/BrandRibbons';
import Button from '../../components/common/Button';
import Page from '../../components/common/Page';
import Modal from '../../components/common/Modal';
import Price from '../../components/common/Price';
import ErrorState from '../../components/common/ErrorState';
import StickyBar from '../../components/common/StickyBar';
import NoticeLine from '../../components/common/NoticeLine';
import Skeleton from '../../components/common/Skeleton';
import OrderNumber from '../../components/common/OrderNumber';
import OrderDate from '../../components/common/OrderDate';
import { triggerHaptic } from '../../utils/haptics';
import { deriveOrderUiState, formatCountdownTime } from '../../utils/orderState';
import { getServerTimeOffset } from '../../api/client';
import Sheet from '../../components/common/Sheet';
import EmptyState from '../../components/common/EmptyState';
import Money from '../../components/common/Money';
import { buildOrderTimeline } from '../../utils/orderTimeline';
import { buildOrderShareText } from '../../utils/orderShare';
import { createIdempotencySession } from '../../utils/idempotency';
import { t } from '../../utils/strings';
import { uploadErrorMessage, isOrderNotFound, shouldRefreshOnFocus } from '../../utils/orderErrors';
import { describeApiError } from '../../api/errorMapper';
import styles from './OrderDetailPage.module.css';

/**
 * Authenticated Payment Proof Viewer
 * Fetches private receipt image blob via authenticated apiClient,
 * manages object URL lifecycle and memory cleanup, and supports full-size zoom.
 */
function PaymentProofViewer({ orderNumber, proof, localPreview, onOpenFull }) {
  const [blobUrl, setBlobUrl] = useState(localPreview || null);
  const [loading, setLoading] = useState(!localPreview && Boolean(proof?.id));
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (localPreview) {
      setBlobUrl(localPreview);
      setLoading(false);
      setError(null);
      return;
    }

    if (!proof?.id || !orderNumber) {
      setLoading(false);
      return;
    }

    let active = true;
    let createdUrl = null;
    setLoading(true);
    setError(null);

    const req = ordersApi?.getPaymentProofImage?.(orderNumber, proof.id);
    if (!req || typeof req.then !== 'function') {
      setLoading(false);
      return;
    }

    req
      .then((blob) => {
        if (!active) return;
        if (blob instanceof Blob) {
          createdUrl = URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
        } else {
          setError('صيغة الصورة غير مدعومة');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'تعذر تحميل صورة الإشعار');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [orderNumber, proof?.id, localPreview, retryCount]);

  if (loading) {
    return (
      <div className={styles.proofLoadingBox}>
        <Loader2 size={18} className={styles.spinner} />
        <span>جاري التحميل...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.proofErrorBox}>
        <AlertCircle size={16} />
        <span>{error}</span>
        <button
          type="button"
          className={styles.retryBtn}
          onClick={() => setRetryCount((c) => c + 1)}
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!blobUrl) return null;

  return (
    <div
      className={styles.proofThumbnailBox}
      onClick={() => onOpenFull(blobUrl)}
      role="button"
      tabIndex={0}
      aria-label="عرض إشعار التحويل بالحجم الكامل"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onOpenFull(blobUrl);
      }}
    >
      <img
        src={blobUrl}
        alt="صورة إشعار التحويل"
        className={styles.proofThumbImg}
      />
      <div className={styles.proofThumbOverlay}>
        <ZoomIn size={16} />
        <span>تكبير</span>
      </div>
    </div>
  );
}

/**
 * Isolated Countdown Timer to prevent full page re-renders every 1s
 */
function OrderCountdown({ lockExpiresAt, secondsRemaining, isExpired, onExpire }) {
  const [remaining, setRemaining] = useState(() => {
    if (isExpired) return 0;
    const offset = getServerTimeOffset();
    const expiresAt = lockExpiresAt ? new Date(lockExpiresAt).getTime() : 0;
    if (expiresAt > 0) {
      return Math.max(0, Math.floor((expiresAt - (Date.now() + offset)) / 1000));
    }
    return typeof secondsRemaining === 'number' ? Math.max(0, Math.floor(secondsRemaining)) : 0;
  });

  useEffect(() => {
    if (isExpired) {
      setRemaining(0);
      return;
    }

    const interval = setInterval(() => {
      const offset = getServerTimeOffset();
      const expiresAt = lockExpiresAt ? new Date(lockExpiresAt).getTime() : 0;
      let nextRemaining = 0;
      if (expiresAt > 0) {
        nextRemaining = Math.max(0, Math.floor((expiresAt - (Date.now() + offset)) / 1000));
      } else if (typeof secondsRemaining === 'number') {
        nextRemaining = Math.max(0, remaining - 1);
      }

      setRemaining(nextRemaining);

      if (nextRemaining <= 0) {
        clearInterval(interval);
        if (typeof onExpire === 'function') {
          onExpire();
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockExpiresAt, secondsRemaining, isExpired, onExpire, remaining]);

  if (isExpired || remaining <= 0) {
    return <span className={styles.countdownText} dir="ltr">00:00:00</span>;
  }

  return (
    <span className={styles.countdownText} dir="ltr">
      {formatCountdownTime(remaining)}
    </span>
  );
}

export default function OrderDetailPage({
  initialOrder = null,
  initialLoading = null,
} = {}) {
  const { orderNumber } = useParams();
  const outlet = useOutletContext();
  const orderHelpUrl = buildWhatsAppLink(outlet?.shopInfo?.whatsapp, orderHelpMessage(orderNumber));
  const navigate = useNavigate();
  const location = useLocation();
  const { success, error: toastError } = useToast();

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(initialLoading ?? (initialOrder === null));
  const [error, setError] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [uploadedProofThumbnail, setUploadedProofThumbnail] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [fullPreviewUrl, setFullPreviewUrl] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [reordering, setReordering] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const reorderKeyRef = useRef(createIdempotencySession());
  const lastLoadRef = useRef(Date.now());
  const [isCardHighlighted, setIsCardHighlighted] = useState(false);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const uploadCardRef = useRef(null);
  const hasScrolledRef = useRef(false);

  const totalAmount = order?.total_sdg ?? order?.total_amount_sdg ?? 0;

  // Load Order Data
  // Latest-request guard: when orderNumber changes (or a poll overlaps a reload) an older,
  // slower response must not overwrite the newer order on screen.
  const loadSeqRef = useRef(0);
  const loadOrder = useCallback(async (showLoading = true) => {
    const seq = ++loadSeqRef.current;
    const isLatest = () => seq === loadSeqRef.current;
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const res = await ordersApi.getOrderDetail(orderNumber);
      if (!isLatest()) return;
      const data = res.data;
      lastLoadRef.current = Date.now();
      setNotFound(false);
      setOrder(data);
    } catch (err) {
      if (!isLatest()) return;
      if (isOrderNotFound(err)) {
        setNotFound(true);
        setOrder(null);
      } else {
        setError(describeApiError(err, 'تعذر تحميل بيانات الطلب. أعد المحاولة').message);
      }
    } finally {
      if (showLoading && isLatest()) setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (initialOrder === null) {
      loadOrder(true);
    }
  }, [orderNumber, initialOrder, loadOrder]);

  // No polling (docs/HOSTING-LIMITS.md): refresh when the tab regains focus, at most once a minute.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && shouldRefreshOnFocus(lastLoadRef.current)) {
        loadOrder(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [loadOrder]);

  // Auto-scroll to upload card if navigated right after creation
  useEffect(() => {
    if (
      !loading &&
      order &&
      location.state?.justCreated &&
      !hasScrolledRef.current &&
      uploadCardRef.current
    ) {
      hasScrolledRef.current = true;
      const isReducedMotion =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ||
          document.documentElement?.getAttribute('data-motion') === 'reduced');

      uploadCardRef.current.scrollIntoView({
        behavior: isReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });

      setIsCardHighlighted(true);
      const timer = setTimeout(() => {
        setIsCardHighlighted(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [loading, order, location.state?.justCreated]);

  // Copy helper with robust fallback
  const handleCopy = async (text, key, msg = 'نُسخ') => {
    if (!text) return;
    triggerHaptic(10);
    const str = String(text);

    let succeeded = false;
    if (navigator?.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(str);
        succeeded = true;
      } catch {
        succeeded = false;
      }
    }

    if (!succeeded) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = str;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        succeeded = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        succeeded = false;
      }
    }

    if (succeeded) {
      setCopiedKey(key);
      success(msg);
      setTimeout(() => setCopiedKey(null), 2000);
    } else {
      toastError('تعذر نسخ النص تلقائياً');
    }
  };

  // File selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setUploadError('الملف ليس صورة صالحة. اختر صورة بصيغة JPG أو PNG أو WebP.');
      e.target.value = '';
      return;
    }

    setUploadError(null);
    setProofFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setProofPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Submit proof
  const handleUploadSubmit = async () => {
    if (!proofFile || uploading) return;

    setUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append('proof_image', proofFile);

    try {
      const res = await ordersApi.uploadPaymentProof(orderNumber, formData);
      success('أُرسل الإشعار. بانتظار مراجعة المحل.');
      setUploadedProofThumbnail(proofPreview);
      setProofFile(null);
      setProofPreview(null);
      if (res?.data) {
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                status: res.data.order_status || 'payment_review',
                payment: res.data.payment || prev.payment,
                proofs: res.data.proof ? [...(prev.proofs || []), res.data.proof] : prev.proofs,
                payment_proofs: res.data.proof ? [...(prev.payment_proofs || []), res.data.proof] : prev.payment_proofs,
              }
            : prev
        );
      }
      loadOrder(false);
    } catch (err) {
      const msg = uploadErrorMessage(err);
      setUploadError(msg);
      if (err?.status === 409) loadOrder(false);
    } finally {
      setUploading(false);
    }
  };

  // Reorder
  const handleReorder = async () => {
    setReordering(true);
    try {
      const attempt = reorderKeyRef.current.begin({ reorder: orderNumber }, orderNumber);
      const res = await ordersApi.reorder(orderNumber, { idempotencyKey: attempt.key });
      const newOrder = res.data;
      reorderKeyRef.current.reportSuccess();
      success('أُنشئ طلب جديد');
      navigate(`/orders/${newOrder.order_number || newOrder.id}`, { replace: true });
    } catch (err) {
      toastError(describeApiError(err, 'تعذر إعادة الطلب. أعد المحاولة').message);
    } finally {
      setReordering(false);
    }
  };

  // Cancel (customer: only while awaiting payment), confirmed in a sheet
  const handleCancel = async () => {
    setCancelling(true);
    try {
      await ordersApi.cancelOrder(orderNumber);
      success('أُلغي الطلب');
      setCancelOpen(false);
      loadOrder(false);
    } catch (err) {
      toastError(describeApiError(err, 'تعذر إلغاء الطلب. أعد المحاولة').message);
      setCancelOpen(false);
      loadOrder(false);
    } finally {
      setCancelling(false);
    }
  };

  // Share a plain-text summary (no bank or contact details)
  const handleShare = async () => {
    const text = buildOrderShareText(order);
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    handleCopy(text, 'share', 'نُسخ ملخص الطلب');
  };

  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <AppBar
          tone="navy"
          overlap={36}
          title="تفاصيل الطلب"
          showBack={true}
          backTo="/orders"
        />
        <Page className={styles.container}>
          <Skeleton height="200px" borderRadius="var(--radius-panel)" />
        </Page>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className={styles.pageWrapper}>
        <AppBar tone="navy" overlap={36} title="تفاصيل الطلب" showBack backTo="/orders" />
        <Page className={styles.container}>
          <EmptyState
            icon={SearchX}
            title="الطلب غير موجود"
            description="تحقق من رقم الطلب أو افتح طلباتي لعرض طلباتك."
            action={<Button variant="primary" onClick={() => navigate('/orders')}>الانتقال إلى طلباتي</Button>}
          />
        </Page>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className={styles.pageWrapper}>
        <AppBar
          tone="navy"
          overlap={36}
          title="تفاصيل الطلب"
          showBack={true}
          backTo="/orders"
        />
        <Page className={styles.container}>
          <ErrorState
            message={error || 'الطلب غير موجود'}
            onRetry={() => loadOrder(true)}
          />
        </Page>
      </div>
    );
  }

  const offset = getServerTimeOffset();
  const uiState = deriveOrderUiState(order, Date.now(), offset);

  const isPending = uiState.stage === 'pending_payment';
  const isReview = uiState.stage === 'payment_review';
  const isRejected = uiState.stage === 'rejected';
  const isExpired = uiState.stage === 'expired';
  const isConfirmed = uiState.stage === 'confirmed';
  const isCompleted = uiState.stage === 'completed';
  const _isCancelled = order.status === 'cancelled';
  const paymentAccounts = order.payment_accounts || [];
  const timeline = buildOrderTimeline(order);

  return (
    <div className={styles.pageWrapper}>
      {/* Rebuilt Header: Dedicated rows for title, date, and status chip so no overlap occurs at 320px width */}
      <AppBar
        tone="navy"
        overlap={36}
        showBack={true}
        backTo="/orders"
        showCart={false}
        headerContent={
          <div className={styles.orderHeaderContent}>
            <div className={styles.orderHeaderTitleRow}>
              <h1 className={styles.orderHeaderTitle}>
                <span>طلب </span>
                <OrderNumber value={order.order_number} withHash />
              </h1>
            </div>
            {/* Status beside the date: title + chip on one row wrapped the number onto a
                second line at 360px (a ~220px navy slab). */}
            <div className={styles.orderHeaderDateRow}>
              <span className={styles.headerStatusChip}>{uiState.label}</span>
              <OrderDate date={order.created_at} label="تاريخ الطلب:" />
            </div>
          </div>
        }
      />

      <Page className={styles.container}>
        {/* Payment Confirmed State Card (shown when confirmed or completed) */}
        {(isConfirmed || isCompleted) && (
          <div className={styles.confirmedCard}>
            <CheckCircle2 size={26} className={styles.confirmedIcon} aria-hidden="true" />
            <div className={styles.confirmedInfo}>
              <h2 className={styles.confirmedTitle}>تأكد استلام الدفع</h2>
              <p className={styles.confirmedSubtitle}>
                تمت مراجعة إشعار التحويل وتأكيد المبلغ بنجاح. طلبك قيد التجهيز الآن.
              </p>
              <div className={styles.confirmedAmountRow}>
                <span className={styles.confirmedAmountLabel}>المبلغ المدفوع:</span>
                <Price value={totalAmount} size="lg" tone="navy" />
              </div>
            </div>
          </div>
        )}

        {/* Payment Review State Card (shown when receipt uploaded and awaiting verification) */}
        {isReview && (
          <div className={styles.reviewCard}>
            <Clock size={24} className={styles.reviewIcon} aria-hidden="true" />
            <div className={styles.reviewInfo}>
              <h2 className={styles.reviewTitle}>إشعار التحويل قيد المراجعة</h2>
              <p className={styles.reviewSubtitle}>
                وصل إشعار التحويل. يطابق المحل العملية ثم يؤكد الطلب.
              </p>
              <div className={styles.confirmedAmountRow}>
                <span className={styles.confirmedAmountLabel}>المبلغ المطلوب:</span>
                <Price value={totalAmount} size="md" tone="navy" />
              </div>
            </div>
          </div>
        )}

        {/* 1. Price-Lock Dark Card (Shown ONLY while awaiting payment and lock active) */}
        {isPending && !isExpired && (
          <div className={styles.priceLockCard}>
            <BrandRibbons variant="panel" />

            <div className={styles.darkCardInner}>
              <div className={styles.countdownSection}>
                <span className={styles.countdownLabel}>
                  السعر مثبت لمدة
                  <span className={styles.srOnly}>المتبقي لتثبيت السعر</span>
                </span>
                <div className={styles.countdownClock}>
                  <Clock size={18} strokeWidth={1.75} className={styles.clockIcon} aria-hidden="true" />
                  <OrderCountdown
                    lockExpiresAt={order.lock_expires_at}
                    secondsRemaining={order.seconds_remaining}
                    isExpired={isExpired}
                    onExpire={() => loadOrder(false)}
                  />
                </div>
              </div>

              <div className={styles.darkCardDivider} />

              <div className={styles.amountSection}>
                <div className={styles.amountTextCol}>
                  <span className={styles.amountLabel}>المبلغ المطلوب</span>
                  <div className={styles.amountValueRow}>
                    <Price value={totalAmount} size="hero" tone="onDark" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(totalAmount, 'amount', 'نُسخ المبلغ')}
                  className={styles.copyAmountBtn}
                  title="نسخ المبلغ"
                >
                  {copiedKey === 'amount' ? <Check size={18} /> : <Copy size={18} />}
                  <span>نسخ</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Expired State Notice */}
        {isExpired && (
          <div className={styles.expiredCard}>
            <AlertCircle size={20} className={styles.warningIcon} aria-hidden="true" />
            <div className={styles.expiredInfo}>
              <p className={styles.expiredTitle}>انتهت مهلة تثبيت السعر.</p>
              <p className={styles.expiredSubtitle}>انتهت مهلة تثبيت السعر. يمكنك إعادة الطلب بالسعر الحالي.</p>
              <Button
                variant="secondary"
                onClick={handleReorder}
                disabled={reordering}
                className={styles.reorderBtn}
              >
                {reordering ? <Loader2 size={16} className={styles.spinner} /> : 'أعد الطلب بالسعر الحالي'}
              </Button>
            </div>
          </div>
        )}

        {/* Rejected State Notice */}
        {isRejected && (
          <div className={styles.rejectedCard}>
            <AlertCircle size={20} className={styles.dangerIcon} aria-hidden="true" />
            <div className={styles.rejectedInfo}>
              <p className={styles.rejectedTitle}>رُفض الإشعار السابق</p>
              <p className={styles.rejectedReason}>{uiState.message}</p>
              <p className={styles.rejectedActionText}>أرفق إشعارًا بديلًا أدناه لمراجعة الطلب.</p>
            </div>
          </div>
        )}

        {/* 2. Card "حساب التحويل" (Only when awaiting payment) */}
        {(isPending || isRejected) && (
        <section
          className={styles.accountsSection}
          aria-label="حسابات التحويل"
        >
          <h2 className={styles.sectionTitle}>حساب التحويل</h2>
          <div className={styles.accountsList}>
            {paymentAccounts.length > 0 ? (
              paymentAccounts.map((acc, idx) => (
                <div key={acc.id || idx} className={styles.accountCard}>
                  <div className={styles.accountHeader}>
                    <strong className={styles.bankName}>{acc.bank_name}</strong>
                    {acc.account_name && (
                      <span className={styles.accountHolder}>{acc.account_name}</span>
                    )}
                  </div>

                  <div className={styles.accountNumberRow}>
                    <bdi dir="ltr" className={styles.accountNumber}>
                      {acc.account_number}
                    </bdi>
                    <button
                      type="button"
                      onClick={() => handleCopy(acc.account_number, `acc-${acc.id || idx}`, 'نُسخ رقم الحساب')}
                      className={styles.copyBtn}
                      title="نسخ رقم الحساب"
                    >
                      {copiedKey === `acc-${acc.id || idx}` ? <Check size={16} /> : <Copy size={16} />}
                      <span>نسخ</span>
                    </button>
                  </div>

                  {acc.notes && <p className={styles.accountNotes}>{acc.notes}</p>}
                </div>
              ))
            ) : (
              <div className={styles.accountCard}>
                <div className={styles.accountHeader}>
                  <strong className={styles.bankName}>حساب التحويل البنكي</strong>
                </div>
                <p className={styles.accountNotes}>
                  اتصل بالمحل للحصول على حساب التحويل البنكي.
                </p>
              </div>
            )}
          </div>
        </section>
        )}

        {/* 3. Card Payment Review vs Upload Proof (Receipt Card) */}
        {isReview ? (
          <section className={styles.receiptCard} aria-label="حالة إشعار التحويل">
            <h2 className={styles.sectionTitle}>إشعار التحويل</h2>
            <div className={styles.proofUploadedStatus}>
              <span className={styles.successPill}>
                أُرسل الإشعار. في انتظار مراجعة المحل.
              </span>
              <p className={styles.receiptSecondaryText}>
                جارٍ مراجعة إشعار التحويل.
              </p>
              {(uploadedProofThumbnail || uiState.latestProof) && (
                <PaymentProofViewer
                  orderNumber={orderNumber}
                  proof={uiState.latestProof}
                  localPreview={uploadedProofThumbnail}
                  onOpenFull={(url) => setFullPreviewUrl(url)}
                />
              )}
            </div>
          </section>
        ) : isConfirmed || isCompleted ? (
          <section className={styles.receiptCard} aria-label="حالة إشعار التحويل">
            <h2 className={styles.sectionTitle}>حالة الدفع</h2>
            <div className={styles.proofUploadedStatus}>
              <span className={styles.successPill}>
                تأكد الدفع.
              </span>
              <p className={styles.receiptSecondaryText}>
                استُلم المبلغ وتأكد الطلب.
              </p>
              {(uploadedProofThumbnail || uiState.latestProof) && (
                <PaymentProofViewer
                  orderNumber={orderNumber}
                  proof={uiState.latestProof}
                  localPreview={uploadedProofThumbnail}
                  onOpenFull={(url) => setFullPreviewUrl(url)}
                />
              )}
            </div>
          </section>
        ) : isPending || isRejected ? (
          <section
            id="upload-proof-card"
            ref={uploadCardRef}
            className={`${styles.uploadCard} ${isCardHighlighted ? styles.uploadCardHighlight : ''}`}
            aria-label={isRejected ? 'إشعار التحويل البديل' : 'إشعار التحويل'}
          >
            <h2 className={styles.sectionTitle}>
              {isRejected ? 'إشعار التحويل البديل' : 'إشعار التحويل'}
            </h2>

            <div className={styles.uploadBody}>
              <p className={styles.uploadNotice}>
                صورة واضحة تُظهر المبلغ ورقم العملية.
              </p>

              {uploadError && (
                <p className={styles.uploadErrorText} role="alert">
                  {uploadError}
                </p>
              )}
              {uploadError === t('receipt.failed') && (
                <p className={styles.uploadNotice}>
                  {proofFile && (
                    <button type="button" className={styles.linkBtn} onClick={handleUploadSubmit} disabled={uploading}>{t('net.retry')}</button>
                  )}
                  {orderHelpUrl && (
                    <a className={styles.linkBtn} href={orderHelpUrl} target="_blank" rel="noopener noreferrer">{t('net.whatsapp')}</a>
                  )}
                </p>
              )}

              {/* Hidden file inputs */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className={styles.hiddenInput}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className={styles.hiddenInput}
              />

              {/* Choose / Capture buttons */}
              {!proofPreview && (
                <div className={styles.pickButtonsRow}>
                  <Button
                    variant="secondary"
                    onClick={() => cameraInputRef.current?.click()}
                    className={styles.pickBtn}
                  >
                    <Camera size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>التقاط صورة</span>
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => galleryInputRef.current?.click()}
                    className={styles.pickBtn}
                  >
                    <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>اختيار من المعرض</span>
                  </Button>
                </div>
              )}

              {/* Preview & Submit */}
              {proofPreview && (
                <div className={styles.previewContainer}>
                  <img src={proofPreview} alt="صورة إشعار التحويل" className={styles.previewImg} />
                  <div className={styles.previewActions}>
                    <Button
                      variant="primary"
                      onClick={handleUploadSubmit}
                      disabled={uploading}
                      className={styles.submitProofBtn}
                    >
                      {uploading ? <Loader2 size={18} className={styles.spinner} /> : 'إرسال الإشعار'}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setProofFile(null);
                        setProofPreview(null);
                      }}
                      disabled={uploading}
                      className={styles.cancelPreviewBtn}
                    >
                      تغيير الصورة
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : null}

        {/* Notification permission comes after the upload step, not between the bank
            accounts and the upload card (the step the customer is here for). */}
        {isPending && <PushPermissionSheet variant="customer" />}

        {/* 4. Notice line */}
        <NoticeLine variant="secondary" className={styles.noticeLine}>
          بعد المراجعة نُشعرك بتأكيد الدفع.
        </NoticeLine>

        {/* Timeline: derived from the real order state machine */}
        <section className={styles.timelineCard} aria-label="مراحل الطلب">
          <h2 className={styles.sectionTitle}>حالة الطلب</h2>
          <ol className={styles.timeline}>
            {timeline.map((step, i) => {
              const circle = step.state === 'done'
                ? styles.stepDoneCircle
                : step.state === 'current'
                ? styles.stepCurrentCircle
                : step.state === 'rejected' || step.state === 'cancelled'
                ? styles.stepRejectedCircle
                : step.state === 'expired'
                ? styles.stepExpiredCircle
                : styles.stepFutureCircle;
              const stateText = { done: 'تمت', current: 'الحالية', rejected: 'مرفوض', cancelled: 'ملغي', expired: 'منتهي', upcoming: 'قادمة' }[step.state];
              return (
                <li key={step.key} className={styles.timelineItem} aria-current={step.state === 'current' ? 'step' : undefined}>
                  <div className={styles.timelineStep}>
                    <div className={circle}>
                      {step.state === 'done' && <Check size={18} strokeWidth={2.6} aria-hidden="true" />}
                      {(step.state === 'rejected' || step.state === 'cancelled' || step.state === 'expired') && <XCircle size={18} aria-hidden="true" />}
                    </div>
                    <div className={styles.stepInfo}>
                      <span className={styles.stepTitle}>{step.label}</span>
                      <span className={styles.stepNote}>
                        <span className={styles.srOnly}>{stateText}: </span>
                        {step.at ? formatDate(step.at) : stateText}
                        {step.note ? ` · ${step.note}` : ''}
                      </span>
                    </div>
                  </div>
                  {i < timeline.length - 1 && <div className={styles.stepConnector} />}
                </li>
              );
            })}
          </ol>
        </section>

        {/* Items and totals, with the coupon line when one was used */}
        {Array.isArray(order.items) && order.items.length > 0 && (
          <section className={styles.timelineCard} aria-label="ملخص الطلب">
            <h2 className={styles.sectionTitle}>ملخص الطلب</h2>
            <ul className={styles.summaryList}>
              {order.items.map((it) => (
                <li key={it.id} className={styles.summaryRow}>
                  <span dir="auto">{it.name} <bdi dir="ltr">× {it.quantity}</bdi></span>
                  <Money value={it.line_total_sdg} size="sm" tone="navy" />
                </li>
              ))}
              {Number(order.discount_sdg) > 0 && (
                <li className={styles.summaryRow}><span><DiscountLabel percent={order.app_discount_percent_snapshot} /></span><span>- <Money value={order.discount_sdg} size="sm" tone="success" /></span></li>
              )}
              {Number(order.coupon_discount_sdg) > 0 && (
                <li className={styles.summaryRow}><span>رمز الخصم <bdi dir="ltr">{order.coupon_code}</bdi></span><span>- <Money value={order.coupon_discount_sdg} size="sm" tone="success" /></span></li>
              )}
              {Number(order.delivery_fee_sdg) > 0 && (
                <li className={styles.summaryRow}><span>رسوم التوصيل</span><Money value={order.delivery_fee_sdg} size="sm" tone="navy" /></li>
              )}
              <li className={styles.summaryRow}>
                <span>{order.delivery_type === 'delivery' ? 'التوصيل' : 'الاستلام من المحل'}</span>
                {order.delivery_type === 'delivery' && (
                  <span dir="auto">{[order.shipping_zone_name, order.delivery_address].filter(Boolean).join('، ')}</span>
                )}
              </li>
              <li className={`${styles.summaryRow} ${styles.summaryTotal}`}><span>الإجمالي</span><Money value={totalAmount} size="md" tone="primary" /></li>
            </ul>
            <div className={styles.secondaryActions}>
              <Button variant="secondary" icon={Share2} onClick={handleShare}>مشاركة ملخص الطلب</Button>
              {order.status === 'pending_payment' && !isExpired && (
                <Button variant="danger" onClick={() => setCancelOpen(true)}>إلغاء الطلب</Button>
              )}
            </div>
          </section>
        )}

        {/* Order help: WhatsApp to the shop with the order number prefilled */}
        {orderHelpUrl && (
          <a
            className={styles.orderHelpLink}
            href={orderHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>استفسر عن هذا الطلب عبر واتساب</span>
          </a>
        )}

        {/* Sticky Bottom Button (only while order needs upload) */}
        {(isPending || isRejected) && !isExpired && (
          <StickyBar className={styles.stickyBar}>
            <button
              type="button"
              onClick={() => {
                uploadCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className={styles.stickyUploadBtn}
            >
              <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{isRejected ? 'ارفع إشعارًا جديدًا' : 'ارفع إشعار التحويل'}</span>
            </button>
          </StickyBar>
        )}

        <Sheet
          isOpen={cancelOpen}
          onClose={() => !cancelling && setCancelOpen(false)}
          title="إلغاء الطلب"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={cancelling}>الاحتفاظ بالطلب</Button>
              <Button variant="danger" onClick={handleCancel} loading={cancelling}>إلغاء الطلب</Button>
            </>
          }
        >
          <p>سيُلغى الطلب ويُفرج عن الأجهزة المحجوزة. لا يمكن التراجع عن الإلغاء، ويمكنك إنشاء طلب جديد بالسعر الحالي.</p>
        </Sheet>

        {/* Full-size Proof Preview Modal */}
        <Modal
          isOpen={Boolean(fullPreviewUrl)}
          onClose={() => setFullPreviewUrl(null)}
          variant="image"
          ariaLabel="عرض صورة الإشعار"
        >
          {fullPreviewUrl && (
            <img
              src={fullPreviewUrl}
              alt="صورة إشعار التحويل كاملة"
              className={styles.modalFullImg}
            />
          )}
        </Modal>
      </Page>
    </div>
  );
}
