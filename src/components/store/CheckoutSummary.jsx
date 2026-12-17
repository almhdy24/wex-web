import DiscountLabel from './DiscountLabel';
import React, { useId, useState } from 'react';
import { ChevronDown, Tag as TagIcon, X } from 'lucide-react';
import Money from '../common/Money';
import Skeleton from '../common/Skeleton';
import NoticeLine from '../common/NoticeLine';
import { formatHoursAr } from '../../utils/arabicDuration';
import styles from './CheckoutSummary.module.css';
import { plural } from '../../utils/plural';

/**
 * Order summary for checkout. Always on screen: a sticky aside on desktop, a collapsible panel on mobile
 * (collapsed it still shows the total). Holds the coupon field and the one price-lock line.
 *
 * @param {object} props
 * @param {Array<{id: number|string, name: string, quantity: number, price_sdg?: number}>} props.items
 * @param {{subtotal: number, appDiscount: number, appDiscountPercent: number, couponDiscount: number, couponCode: string|null, fee: number, total: number, exact: boolean}} props.totals
 * @param {boolean} props.loading true while the server quote is being fetched
 * @param {boolean} props.deliveryChosen
 * @param {boolean} [props.zoneMissing]
 * @param {number} props.lockHours
 * @param {{value: string, onChange: (v: string) => void, onApply: () => void, onRemove: () => void, busy: boolean, error: string, applied: boolean, enabled: boolean}} props.coupon
 * @param {boolean} [props.forceOpen] expands the panel (a coupon error must be visible)
 */
export default function CheckoutSummary({ items, totals, loading, deliveryChosen, zoneMissing = false, lockHours, coupon, forceOpen = false, quoteFailed = false, onRetryQuote }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const expanded = open || forceOpen;

  return (
    <section className={styles.summary} aria-labelledby={`${panelId}-title`}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <span id={`${panelId}-title`} className={styles.title}>ملخص الطلب</span>
        {/* the total is shown once, in the total row below (and in the sticky bar) */}
        <span className={styles.toggleCount}>{plural('قطعة', items.reduce((n, i) => n + (Number(i.quantity) || 0), 0))}</span>
        <ChevronDown size={18} aria-hidden="true" className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
      </button>

      <div id={panelId} className={`${styles.panel} ${expanded ? styles.panelOpen : ''}`}>
        <ul className={styles.items}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              <span className={styles.itemName} dir="auto">{item.name}</span>
              <span className={styles.itemQty} dir="ltr">× {item.quantity}</span>
              <Money value={(item.price_sdg || 0) * item.quantity} size="sm" tone="navy" />
            </li>
          ))}
        </ul>

        {coupon.enabled && (
          <div className={styles.couponBox}>
            {coupon.applied ? (
              <div className={styles.couponApplied}>
                <TagIcon size={16} aria-hidden="true" />
                <span>رمز الخصم <bdi dir="ltr">{totals.couponCode}</bdi></span>
                <button type="button" className={styles.couponRemove} onClick={coupon.onRemove} disabled={coupon.busy} aria-label="إزالة رمز الخصم">
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <form
                className={styles.couponForm}
                onSubmit={(e) => { e.preventDefault(); coupon.onApply(); }}
                noValidate
              >
                <label htmlFor="checkout-coupon-input" className={styles.couponLabel}>رمز الخصم</label>
                <div className={styles.couponRow}>
                  <input
                    id="checkout-coupon-input"
                    type="text"
                    name="coupon"
                    value={coupon.value}
                    disabled={coupon.busy}
                    onChange={(e) => coupon.onChange(e.target.value)}
                    className={styles.couponInput}
                    dir="ltr"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="done"
                    maxLength={32}
                    aria-invalid={Boolean(coupon.error)}
                    aria-describedby={coupon.error ? 'checkout-coupon-error' : undefined}
                  />
                  <button
                    type="submit"
                    className={styles.couponBtn}
                    disabled={coupon.busy || !coupon.value.trim()}
                  >
                    {coupon.busy ? 'جارٍ التحقق...' : 'تطبيق'}
                  </button>
                </div>
                {coupon.error && (
                  <span id="checkout-coupon-error" role="alert" className={styles.couponError}>{coupon.error}</span>
                )}
              </form>
            )}
          </div>
        )}

        <dl className={styles.rows}>
          <div className={styles.row}>
            <dt>المجموع</dt>
            <dd><Money value={totals.subtotal} size="md" tone="navy" /></dd>
          </div>
          {totals.appDiscount > 0 && (
            <div className={styles.row}>
              <dt><DiscountLabel percent={totals.appDiscountPercent} /></dt>
              <dd className={styles.discount}>- <Money value={totals.appDiscount} size="md" tone="success" /></dd>
            </div>
          )}
          {totals.couponDiscount > 0 && (
            <div className={styles.row}>
              <dt>رمز الخصم <bdi dir="ltr">{totals.couponCode}</bdi></dt>
              <dd className={styles.discount}>- <Money value={totals.couponDiscount} size="md" tone="success" /></dd>
            </div>
          )}
          <div className={styles.row}>
            <dt>رسوم التوصيل</dt>
            <dd>{zoneMissing ? 'حسب المنطقة' : !deliveryChosen || totals.fee === 0 ? 'مجانًا' : <Money value={totals.fee} size="md" tone="navy" />}</dd>
          </div>
        </dl>
      </div>

      <div className={styles.totalRow} aria-live="polite">
        <span className={styles.totalLabel}>{zoneMissing || quoteFailed ? 'الإجمالي التقديري' : 'الإجمالي'}</span>
        {loading ? (
          <Skeleton width="96px" height="24px" />
        ) : (
          <span className={styles.totalValue}><Money value={totals.total} size="lg" tone="primary" /></span>
        )}
      </div>
      {!totals.exact && !loading && (
        <p className={styles.estimate} role={quoteFailed ? 'alert' : undefined}>
          {quoteFailed
            ? `السعر تقديري. تعذر تأكيده الآن${totals.couponCode ? '، ورمز الخصم لم يُتحقق منه بعد' : ''}. `
            : 'تقدير قبل التأكيد، ويُحسب المبلغ النهائي عند إنشاء الطلب.'}
          {quoteFailed && onRetryQuote && (
            <button type="button" className={styles.retry} onClick={onRetryQuote}>إعادة المحاولة</button>
          )}
        </p>
      )}

      <NoticeLine variant="secondary" className={styles.lockLine}>
        بعد التأكيد يُثبَّت السعر لمدة {lockHours ? formatHoursAr(lockHours) : 'محددة'} لتحوّل المبلغ وترفع إشعار التحويل.
      </NoticeLine>
    </section>
  );
}
