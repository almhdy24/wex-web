import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  Phone,
  Printer,
  Copy,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import { formatSdg, formatRelativeTime, resolveImageUrl } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import ErrorState from '../../components/common/ErrorState';
import { Skeleton } from '../../components/common/Skeleton';
import StatusChip from '../../components/admin/StatusChip';
import ImageViewer from '../../components/admin/ImageViewer';
import Page from '../../components/common/Page';
import ProductImage from '../../components/common/ProductImage';
import OrderNumber, { formatOrderNumber } from '../../components/common/OrderNumber';
import OrderDate from '../../components/common/OrderDate';
import { copyText } from '../../utils/apiToast';
import { ORDER_STATUS_LABELS } from '../../utils/orderState';
import { describeApiError } from '../../api/errorMapper';
import { isProofReviewable, getOrderActions, statusPayload, REJECT_REASONS } from '../../features/orders/orderLogic';
import OrderTimeline from '../../features/orders/OrderTimeline';
import OrderActionSheet from '../../features/orders/OrderActionSheet';
import OrderActionBar from '../../features/orders/OrderActionBar';
import WhatsAppMessage from '../../features/orders/WhatsAppMessage';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import flow from '../../features/orders/orders.module.css';
import styles from './AdminOrderDetailPage.module.css';
import { formatHoursAr } from '../../utils/arabicDuration';

function ProofThumbnailItem({ proof, orderNumber, onOpen, reviewable }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    // Track the URL created by THIS effect run; the state value seen by the cleanup
    // closure is the initial null, so receipt blobs were never revoked (memory leak).
    let createdUrl = null;
    adminApi
      .getPaymentProofImage(orderNumber, proof.id)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [orderNumber, proof.id]);

  return (
    <div className={styles.proofHistoryItem}>
      <div className={styles.proofThumbnailBox}>
        {loading ? (
          <Skeleton width="48px" height="48px" borderRadius="var(--radius-sm)" />
        ) : error || !blobUrl ? (
          <div className={styles.proofThumbError}>
            <AlertTriangle size={18} />
          </div>
        ) : (
          <img src={blobUrl} alt="إشعار التحويل" className={styles.proofThumbImg} />
        )}
      </div>

      <div className={styles.proofHistoryInfo}>
        <div className={styles.proofStatusRow}>
          <StatusChip status={proof.status} size="sm" />
          <span className={styles.proofDate}>{formatRelativeTime(proof.created_at)}</span>
        </div>
        <span className={styles.proofSender}>المرسل: {proof.sender_name || '—'}</span>
        <span className={styles.proofRef}>الرقم: {proof.reference_number || '—'}</span>
      </div>

      <Button variant="outline" size="sm" onClick={() => onOpen()} aria-label={`${reviewable ? 'مراجعة' : 'معاينة'} إشعار التحويل ${proof.reference_number || ''}`.trim()}>
        <Eye size={14} />
        <span>{reviewable ? 'مراجعة' : 'معاينة'}</span>
      </Button>
    </div>
  );
}

export default function AdminOrderDetailPage({ initialOrder = null, initialLoading = false } = {}) {
  const { orderNumber } = useParams();
  const { user } = useAuth();
  const { success, apiError } = useToast();

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(initialOrder ? initialLoading : true);
  const [error, setError] = useState(null);

  // Modals
  const [activeAction, setActiveAction] = useState(null);

  // Proof Review Modal
  const [proofModalOpen, setProofModalOpen] = useState(false);
  const [selectedProof, setSelectedProof] = useState(null);
  const [proofImageBlobUrl, setProofImageBlobUrl] = useState(null);
  const [loadingProofImage, setLoadingProofImage] = useState(false);
  const [proofImageFailed, setProofImageFailed] = useState(false);
  const [ackNoImage, setAckNoImage] = useState(false);
  const proofCache = useRef(new Map()); // proof.id -> object URL
  const proofSeq = useRef(0);
  const [reviewAction, setReviewAction] = useState('approve');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewingProof, setReviewingProof] = useState(false);
  const [reviewError, setReviewError] = useState(null);
  const [shopSettings, setShopSettings] = useState(null);

  useEffect(() => {
    if (user?.role !== 'admin') return; // settings are admin-only; staff print without the shop header
    adminApi
      .getSettings()
      .then((res) => {
        if (res?.data) setShopSettings(res.data);
      })
      .catch(() => {});
  }, [user?.role]);

  // Latest-request guard: when orderNumber changes (or a poll overlaps a reload) an older,
  // slower response must not overwrite the newer order on screen.
  const loadSeqRef = useRef(0);
  const loadOrder = useCallback(async (showLoading = true) => {
    const seq = ++loadSeqRef.current;
    const isLatest = () => seq === loadSeqRef.current;
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getOrderDetail(orderNumber);
      if (!isLatest()) return;
      setOrder(res.data);
    } catch (err) {
      if (!isLatest()) return;
      setError(describeApiError(err, 'تعذر تحميل بيانات الطلب. حاول مجدداً.'));
    } finally {
      if (showLoading && isLatest()) setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (initialOrder === null) {
      loadOrder(true);
    }
  }, [orderNumber, initialOrder, loadOrder]);

  // No polling: re-read the order when the tab regains focus (at most once a minute).
  useFocusRefresh(() => { if (!activeAction && !proofModalOpen) loadOrder(false); }, { enabled: initialOrder === null });

  // Revoke every cached receipt URL when leaving the page.
  useEffect(() => {
    const cache = proofCache.current;
    return () => { cache.forEach((u) => URL.revokeObjectURL(u)); cache.clear(); };
  }, []);

  // Staff-only note (never shown to the customer)
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const handleAddNote = async (e) => {
    e.preventDefault();
    const text = noteText.trim();
    if (!text) return;
    setSavingNote(true);
    try {
      await adminApi.addOrderNote(orderNumber, text);
      setNoteText('');
      success('تمت إضافة الملاحظة');
      loadOrder(false);
    } catch (err) {
      apiError(err, 'تعذر حفظ الملاحظة');
    } finally {
      setSavingNote(false);
    }
  };

  // Runs a confirmed action. Errors propagate to the sheet, which shows the real message and request id.
  const runAction = async (action, input) => {
    if (action.kind === 'status') {
      await adminApi.updateOrderStatus(orderNumber, statusPayload(action, input));
      success(`تم تحديث حالة الطلب: ${ORDER_STATUS_LABELS[action.to] || action.to}`);
    } else if (action.kind === 'lock') {
      await adminApi.extendLock(orderNumber, Number(input.hours));
      success(`تم تمديد تثبيت السعر ${formatHoursAr(Number(input.hours))}`);
    } else if (action.kind === 'orphan') {
      const res = await adminApi.resetOrphanOrder(orderNumber);
      success(res?.message || 'أُعيد الطلب إلى «في انتظار التحويل البنكي»');
    }
    setActiveAction(null);
    loadOrder(false);
  };

  // A 409/422 means someone else changed the order: reload it and say so (A05).
  const runActionSafe = async (action, input) => {
    try {
      await runAction(action, input);
    } catch (e) {
      if (e?.status === 409 || e?.status === 422) {
        loadOrder(false);
        const m = new Error('تغيّرت حالة الطلب. حُدّثت الصفحة، راجع الحالة ثم أعد المحاولة.');
        m.status = e.status;
        m.requestId = e.requestId;
        throw m;
      }
      throw e;
    }
  };

  // Review actions open the receipt viewer (image + decision); every other action opens its confirm sheet.
  const handleAction = (action) => {
    if (action.kind === 'review') {
      const proof = (order.proofs || order.payment_proofs || []).find((p) => p.id === action.proofId);
      if (proof) openProofReview(proof, action.decision);
      return;
    }
    setActiveAction(action);
  };

  // Receipt image: latest request wins, cached per proof id, retry-able.
  const loadProofImage = async (proof) => {
    const seq = ++proofSeq.current;
    setProofImageFailed(false);
    const cached = proofCache.current.get(proof.id);
    if (cached) {
      setProofImageBlobUrl(cached);
      setLoadingProofImage(false);
      return;
    }
    setProofImageBlobUrl(null);
    setLoadingProofImage(true);
    try {
      const blob = await adminApi.getPaymentProofImage(orderNumber, proof.id);
      if (seq !== proofSeq.current) return;
      const url = URL.createObjectURL(blob);
      proofCache.current.set(proof.id, url);
      setProofImageBlobUrl(url);
    } catch {
      if (seq !== proofSeq.current) return;
      setProofImageFailed(true);
    } finally {
      if (seq === proofSeq.current) setLoadingProofImage(false);
    }
  };

  // Decisions exist only for a pending proof on a payment_review order; anything else is read-only.
  const proofIsReviewable = (proof) => isProofReviewable(order, proof);

  const openProofReview = (proof, action = 'approve') => {
    setSelectedProof(proof);
    setReviewAction(action);
    setReviewNote('');
    setReviewError(null);
    setAckNoImage(false);
    setProofModalOpen(true);
    loadProofImage(proof);
  };

  const closeProofModal = () => { proofSeq.current += 1; setProofModalOpen(false); };

  const handleProofDecision = async (e) => {
    if (e) e.preventDefault();
    if (!selectedProof || !proofIsReviewable(selectedProof)) return;
    if (reviewAction === 'approve' && !proofImageBlobUrl && !ackNoImage) {
      setReviewError({ message: 'تعذر عرض الصورة. أعد المحاولة أو أكّد أنك تحققت من الإشعار بطريقة أخرى.', requestId: null });
      return;
    }

    if (reviewAction === 'reject' && !reviewNote.trim()) {
      setReviewError({ message: adminAr.payments.rejectReasonRequired, requestId: null });
      return;
    }
    if (reviewingProof) return;

    setReviewingProof(true);
    setReviewError(null);
    try {
      await adminApi.reviewPaymentProof(orderNumber, selectedProof.id, {
        action: reviewAction,
        note: reviewNote.trim() || undefined,
      });
      success(reviewAction === 'approve' ? 'تم اعتماد التحويل وتأكيد الطلب' : 'تم رفض الإشعار');
      closeProofModal();
      loadOrder(false);
    } catch (err) {
      if (err?.status === 409 || err?.status === 422) {
        loadOrder(false);
        setReviewError({ message: 'تغيّرت حالة الطلب. حُدّثت الصفحة، راجع الحالة ثم أعد المحاولة.', requestId: err.requestId || null });
      } else {
        setReviewError(describeApiError(err, 'تعذر تنفيذ القرار. حاول مجدداً.'));
      }
    } finally {
      setReviewingProof(false);
    }
  };

  const handleCopySummary = () => {
    if (!order) return;
    const orderNum = formatOrderNumber(order.order_number);
    const summary = `طلب رقم ${orderNum}\nالعميل: ${order.customer_name || '—'} (${order.customer_phone || '—'})\nالمبلغ الإجمالي: ${formatSdg(order.total_sdg)}\nالحالة: ${ORDER_STATUS_LABELS[order.status] || order.status}\nطريقة الاستلام: ${order.delivery_type === 'delivery' ? 'توصيل' : 'استلام من المحل'}`;
    copyText(summary).then((ok) => { if (ok) success('تم نسخ ملخص الطلب إلى الحافظة'); else apiError(null, 'تعذر النسخ. انسخ النص يدوياً.'); });
  };

  const handlePrintSlip = () => {
    window.print();
  };

  if (loading) {
    return (
      <Page className={styles.container}>
        <Skeleton height="36px" width="280px" />
        <div style={{ height: 16 }} />
        <Skeleton height="180px" borderRadius="var(--radius-lg)" />
        <div style={{ height: 16 }} />
        <Skeleton height="320px" borderRadius="var(--radius-lg)" />
      </Page>
    );
  }

  if (!order) {
    return (
      <Page className={styles.container}>
        <ErrorState message={(error && error.message) || 'تعذر تحميل بيانات الطلب'} onRetry={() => loadOrder(true)} />
        {error?.requestId ? <p style={{ textAlign: 'center', fontSize: 'var(--text-caption)' }}>رقم المرجع: <bdi dir="ltr">{error.requestId}</bdi></p> : null}
      </Page>
    );
  }

  const isDelivery = order.delivery_type === 'delivery';

  // Determine Primary Next-Step Action Label, Hint, and Icon
  const proofs = order.proofs || order.payment_proofs || [];
  const canReviewPayment = order.payment?.can_review ?? (proofs.some((p) => p.status === 'pending') || order.status === 'payment_review');

  const actions = getOrderActions(order);
  const barActions = { primary: actions.primary, secondary: [...actions.secondary, ...(actions.danger ? [actions.danger] : [])] };
  const barHint = order.status === 'pending_payment'
    ? (canReviewPayment && proofs.length > 0 ? 'بانتظار مراجعة الإشعار الأخير.' : 'بانتظار إشعار التحويل من العميل.')
    : order.status === 'payment_review' && proofs.length === 0 ? 'طلب قيد المراجعة بلا إشعار تحويل.' : '';

  return (
    <Page className={styles.container}>
      {/* Printable Order Slip (Visible only during window.print) */}
      <div className={styles.printOnlySlip} aria-hidden="true">
        <div className={styles.printHeader}>
          <h1>{shopSettings?.shop_name || 'متجر ويكس تكنولوجي'} — بطاقة طلب</h1>
          <p>
            {shopSettings?.shop_address || ''}
            {shopSettings?.shop_phone && (
              <>
                {' '}| هاتف:{' '}
                <bdi dir="ltr">{shopSettings.shop_phone}</bdi>
              </>
            )}
          </p>
        </div>
        <hr />
        <div className={styles.printMeta}>
          <div><strong>رقم الطلب:</strong> <OrderNumber value={order.order_number} withHash /></div>
          <div><strong>التاريخ:</strong> <OrderDate date={order.created_at} showRelative={false} /></div>
          <div><strong>العميل:</strong> {order.customer?.name || order.customer_name || (order.customer?.email ? order.customer.email.split('@')[0] : (order.customer?.phone || order.customer_phone || order.delivery_phone || '—'))} ({order.customer?.phone || order.customer_phone || order.delivery_phone || '—'})</div>
          <div><strong>طريقة الاستلام:</strong> {isDelivery ? 'توصيل' : 'استلام من المحل'}</div>
        </div>
        <table className={styles.printTable}>
          <thead>
            <tr>
              <th>الجهاز / المنتج</th>
              <th>الكمية</th>
              <th>السعر الفردي</th>
              <th>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {(order.items || []).map((it) => (
              <tr key={it.id || it.product_id}>
                <td>{it.product_name}</td>
                <td>{it.quantity}</td>
                <td>{formatSdg(it.unit_price_sdg)}</td>
                <td>{formatSdg(it.line_total_sdg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.printTotal}>
          <strong>الإجمالي: {formatSdg(order.total_sdg)}</strong>
        </div>
      </div>

      {/* Screen View */}
      <div className={styles.screenView}>
        {error ? (
          <div className={flow.errPanel} role="alert">
            <span>تعذر تحديث بيانات الطلب. المعروض آخر نسخة محمّلة. {error.message}</span>
            {error.requestId ? <span className={flow.errRef}>رقم المرجع: <bdi>{error.requestId}</bdi></span> : null}
            <Button variant="outline" size="sm" onClick={() => loadOrder(false)}>إعادة المحاولة</Button>
          </div>
        ) : null}
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.titleRow}>
              <h1 className={styles.orderTitle}>
                <span>طلب </span>
                <OrderNumber value={order.order_number} withHash />
              </h1>
              <StatusChip status={order.status} size="md" />
            </div>
            <OrderDate date={order.created_at} label="تم الإنشاء:" showRelative />
          </div>

          {/* Secondary Actions Bar (2-column equal-width row on mobile) */}
          <div className={styles.secondaryActions}>
            <Button variant="outline" size="sm" onClick={handlePrintSlip} title={adminAr.orders.printSlip}>
              <Printer size={14} />
              <span>{adminAr.orders.printSlip || 'طباعة بطاقة الطلب'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleCopySummary} title={adminAr.orders.copySummary}>
              <Copy size={14} />
              <span>نسخ الملخص</span>
            </Button>
          </div>
        </header>

        {/* Brand Divider */}
        <div className={styles.titleDivider} aria-hidden="true" />

        {/* Two-Column Grid: Left Details + Right Timeline */}
        <div className={styles.grid}>
          {/* Main Column */}
          <div className={styles.mainCol}>
            {/* Customer Contact Card */}
            <section className={styles.card} aria-label="بيانات العميل">
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>بيانات العميل والتواصل</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.customerRow}>
                  <div>
                    <span className={styles.custName}>
                      {order.customer?.name || order.customer_name || (order.customer?.email ? order.customer.email.split('@')[0] : (order.customer?.phone || order.customer_phone || order.delivery_phone || '—'))}
                    </span>
                    <span className={styles.custPhone}>
                      {order.customer?.phone || order.customer_phone || order.delivery_phone || '—'}
                    </span>
                    <span className={styles.deliveryBadge}>
                      {isDelivery ? 'توصيل إلى العنوان' : 'استلام من المحل'}
                    </span>
                  </div>
                  <div className={styles.custActions}>
                    {(order.customer?.phone || order.customer_phone || order.delivery_phone) && (
                      <>
                        <a href={`tel:${order.customer?.phone || order.customer_phone || order.delivery_phone}`} className={styles.contactBtn}>
                          <Phone size={14} />
                          <span>اتصال هاتف</span>
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <WhatsAppMessage order={order} shopName={shopSettings?.shop_name} />
              </div>
            </section>

            {/* Delivery Details Card */}
            <section className={styles.card} aria-label={adminAr.orders.deliveryDetailsTitle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{adminAr.orders.deliveryDetailsTitle}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.deliveryDetailsGrid}>
                  <div>
                    <span className={styles.fieldLabel}>طريقة الاستلام:</span>
                    <strong className={styles.fieldValue}>{isDelivery ? 'توصيل إلى العنوان' : 'استلام من المحل'}</strong>
                  </div>
                  {isDelivery && (
                    <>
                      <div>
                        <span className={styles.fieldLabel}>المنطقة / الولاية:</span>
                        <strong className={styles.fieldValue}>{order.shipping_zone_name || '—'}</strong>
                      </div>
                      <div>
                        <span className={styles.fieldLabel}>العنوان التفصيلي:</span>
                        <strong className={styles.fieldValue}>{order.delivery_address || '—'}</strong>
                      </div>
                    </>
                  )}
                  {order.courier_name && (
                    <div>
                      <span className={styles.fieldLabel}>مندوب التوصيل:</span>
                      <strong className={styles.fieldValue}>
                        {order.courier_name} {order.courier_phone && `(${order.courier_phone})`}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Order Items List */}
            <section className={styles.card} aria-label={adminAr.orders.itemsTitle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{adminAr.orders.itemsTitle}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.itemsList}>
                  {(order.items || []).map((it) => (
                    <div key={it.id || it.product_id} className={styles.itemRow}>
                      <div className={styles.itemThumb}>
                        <ProductImage
                          src={resolveImageUrl(it.product_image)}
                          alt={it.product_name}
                          type={it.product_type || it.type || 'laptop'}
                        />
                      </div>
                      <div className={styles.itemInfo}>
                        <span className={styles.itemName}>{it.product_name}</span>
                        <span className={styles.itemQuantity}>الكمية: {it.quantity}</span>
                      </div>
                      <div className={styles.itemPrices}>
                        <span className={styles.unitPrice}>{formatSdg(it.unit_price_sdg)}</span>
                        <strong className={styles.lineTotal}>{formatSdg(it.line_total_sdg)}</strong>
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.orderTotalsBreakdown}>
                  <div className={styles.breakdownRow}>
                    <span>المجموع الجزئي:</span>
                    <span>{formatSdg(order.subtotal_sdg)}</span>
                  </div>
                  {order.discount_sdg > 0 && (
                    <div className={styles.breakdownRow}>
                      <span>خصم التطبيق:</span>
                      <span className={styles.discountText}>- {formatSdg(order.discount_sdg)}</span>
                    </div>
                  )}
                  {order.coupon_code ? (
                    <div className={styles.breakdownRow}>
                      <span>قسيمة <bdi dir="ltr">{order.coupon_code}</bdi>:</span>
                      <span className={styles.discountText}>- {formatSdg(order.coupon_discount_sdg || 0)}</span>
                    </div>
                  ) : null}
                  {isDelivery && (
                    <div className={styles.breakdownRow}>
                      <span>رسوم التوصيل:</span>
                      <span>{formatSdg(order.delivery_fee_sdg)}</span>
                    </div>
                  )}
                  <div className={`${styles.breakdownRow} ${styles.finalTotalRow}`}>
                    <strong>الإجمالي النهائي:</strong>
                    <strong>{formatSdg(order.total_sdg)}</strong>
                  </div>
                </div>
              </div>
            </section>

            {/* Payment Proofs History */}
            <section className={styles.card} aria-label={adminAr.orders.proofsHistoryTitle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{adminAr.orders.proofsHistoryTitle}</h2>
              </div>
              <div className={styles.cardBody}>
                {order.status === 'payment_review' && proofs.length === 0 && (
                  <div className={styles.orphanNoticeCard}>
                    <div className={styles.orphanHeader}>
                      <AlertTriangle size={18} />
                      <strong>طلب قيد المراجعة بلا إشعار تحويل</strong>
                    </div>
                    <p className={styles.orphanDesc}>
                      هذا الطلب قيد المراجعة ولا يوجد له إشعار تحويل. أعده إلى «في انتظار التحويل البنكي».
                    </p>
                    <Button variant="outline" size="sm" onClick={() => handleAction(actions.primary)} disabled={actions.primary?.kind !== 'orphan'}>
                      إعادة الطلب إلى «في انتظار التحويل البنكي»
                    </Button>
                  </div>
                )}

                {proofs.length === 0 ? (
                  <p className={styles.emptyNotice}>لا توجد إشعارات دفع مرفوعة حتى الآن.</p>
                ) : (
                  <div className={styles.proofsList}>
                    {proofs.map((proof) => (
                      <ProofThumbnailItem
                        key={proof.id}
                        proof={proof}
                        orderNumber={orderNumber}
                        reviewable={isProofReviewable(order, proof)}
                        onOpen={() => openProofReview(proof, 'approve')}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Side Column: Audit Timeline */}
          <div className={styles.sideCol}>
            <section className={styles.card} aria-label="مسار الطلب">
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>مسار الطلب</h2>
              </div>
              <div className={styles.cardBody}>
                <OrderTimeline order={order} />
              </div>
            </section>
            <section className={styles.card} aria-label="ملاحظة داخلية">
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>ملاحظة داخلية</h2>
              </div>
              <form className={styles.cardBody} onSubmit={handleAddNote}>
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="لا تظهر للعميل"
                  id="order-note"
                  aria-label="نص الملاحظة"
                  style={{ width: '100%', font: 'inherit', padding: 12, borderRadius: 12, border: '1px solid var(--color-border)' }}
                />
                <Button type="submit" variant="outline" size="sm" disabled={savingNote || !noteText.trim()}>
                  حفظ الملاحظة
                </Button>
              </form>
            </section>
            <section className={styles.card} aria-label={adminAr.orders.timelineTitle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{adminAr.orders.timelineTitle}</h2>
              </div>
              <div className={styles.cardBody}>
                {(order.timeline || []).length === 0 ? (
                  <p className={styles.emptyNotice}>لا توجد سجلات متابعة مسجلة.</p>
                ) : (
                  <div className={styles.timeline}>
                    {order.timeline.map((step, idx) => (
                      <div key={idx} className={styles.timelineStep}>
                        <div className={styles.timelineDot} />
                        <div className={styles.timelineContent}>
                          <div className={styles.timelineHeader}>
                            {step.event_type === 'internal_note' || step.type === 'internal_note' ? (
                              <span className={styles.timelineUser}>ملاحظة داخلية</span>
                            ) : (
                              <StatusChip status={step.status} size="sm" />
                            )}
                            <span className={styles.timelineDate}>{formatRelativeTime(step.created_at)}</span>
                          </div>
                          {step.note && <p className={styles.timelineNote}>{step.note}</p>}
                          {step.user_name && <span className={styles.timelineUser}>بواسطة: {step.user_name}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

      </div>

      <OrderActionSheet action={activeAction} onClose={() => setActiveAction(null)} onSubmit={(input) => runActionSafe(activeAction, input)} />

      <OrderActionBar actions={barActions} hint={barHint} busy={reviewingProof} onAction={handleAction} />

      {/* Payment Proof Review Modal */}
      <Modal
        isOpen={proofModalOpen}
        onClose={closeProofModal}
        title="معاينة إشعار الدفع البنكي"
      >
        <div className={styles.modalForm}>
          <div className={styles.proofModalViewer}>
            {loadingProofImage ? (
              <Skeleton height="300px" width="100%" borderRadius="var(--radius-md)" />
            ) : proofImageBlobUrl ? (
              <ImageViewer src={proofImageBlobUrl} alt="صورة إشعار بنكك" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px', padding: '24px', background: 'var(--color-slate-100)', borderRadius: 'var(--radius-md)' }}>
                <AlertTriangle size={32} color="var(--color-warning)" />
                <p role="alert" style={{ margin: 0, fontWeight: 'bold', color: 'var(--color-navy)' }}>تعذر عرض الصورة</p>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-slate-600)', textAlign: 'center' }}>
                  يمكنك إعادة المحاولة، أو رفض الإشعار مع سبب للعميل. الاعتماد يحتاج رؤية الصورة.
                </p>
                <Button variant="outline" size="sm" onClick={() => selectedProof && loadProofImage(selectedProof)}>إعادة المحاولة</Button>
              </div>
            )}
          </div>

          {proofIsReviewable(selectedProof) ? (
          <div className={styles.proofDecisionBox}>
            <div className={styles.decisionTypeRow}>
              <label>
                <input
                  type="radio"
                  name="reviewAction"
                  value="approve"
                  checked={reviewAction === 'approve'}
                  onChange={() => setReviewAction('approve')}
                />
                <span>اعتماد وقبول التحويل</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="reviewAction"
                  value="reject"
                  checked={reviewAction === 'reject'}
                  onChange={() => setReviewAction('reject')}
                />
                <span>رفض الإشعار</span>
              </label>
            </div>

            {reviewAction === 'reject' && (
              <>
                <div className={flow.chips} role="group" aria-label="أسباب جاهزة">
                  {REJECT_REASONS.map((r) => (
                    <button key={r} type="button" className={flow.chip} onClick={() => setReviewNote(r)}>{r}</button>
                  ))}
                </div>
                <Input
                  label="سبب الرفض (يظهر للعميل)"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  required
                />
              </>
            )}
            {reviewError ? (
              <div className={flow.errPanel} role="alert">
                <span>{reviewError.message}</span>
                {reviewError.requestId ? <span className={flow.errRef}>رقم المرجع: <bdi>{reviewError.requestId}</bdi></span> : null}
              </div>
            ) : null}
            {reviewAction === 'approve' && proofImageFailed && !proofImageBlobUrl ? (
              <label className={styles.ackRow}>
                <input type="checkbox" checked={ackNoImage} onChange={(e) => setAckNoImage(e.target.checked)} />
                <span>أؤكد أنني تحققت من التحويل بطريقة أخرى دون الصورة</span>
              </label>
            ) : null}
          </div>
          ) : <p className={flow.confirm}>هذا الإشعار للعرض فقط. لا يمكن اتخاذ قرار عليه في حالة الطلب الحالية.</p>}

          <div className={styles.modalActions}>
            {proofIsReviewable(selectedProof) ? (
            <Button
              variant={reviewAction === 'approve' ? 'primary' : 'danger'}
              size="md"
              onClick={handleProofDecision}
              loading={reviewingProof}
              disabled={reviewAction === 'approve' && loadingProofImage}
            >
              تأكيد القرار
            </Button>
            ) : null}
            <Button variant="outline" size="md" onClick={closeProofModal}>
              إغلاق
            </Button>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
