import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ShoppingCart, ArrowLeft, GitCompare, Plus } from 'lucide-react';
import { useCompare } from '../../context/CompareContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { catalogApi } from '../../api/catalog';
import { describeApiError } from '../../api/errorMapper';
import { getProductImageUrl, getConditionLabel } from '../../utils/formatters';
import { getProductUrl } from '../../utils/productUrl';
import { markDifferences, filterRows, groupRows, cheapestIndex } from '../../utils/compareDiff';
import { GROUP_LABELS } from '../../utils/specGroups';
import ProductImage from '../../components/common/ProductImage';
import Money from '../../components/common/Money';
import Tag from '../../components/common/Tag';
import { Skeleton } from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import LatinText from '../../components/common/LatinText';
import Page from '../../components/common/Page';
import AppBar from '../../components/common/AppBar';
import { t } from '../../content/ar';
import styles from './ComparePage.module.css';

/**
 * Compare (up to 3 devices). Header cards come from the stored selection and show at once; the aligned spec
 * rows come from GET /products/compare?ids= (one cached request per selection, no polling).
 */
export default function ComparePage() {
  const { compareItems, removeFromCompare, clearCompare, maxItems } = useCompare();
  const { addItem } = useCart();
  const { success } = useToast();
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [data, setData] = useState({ status: 'idle', rows: [], products: [], error: null });
  const [attempt, setAttempt] = useState(0);

  const idsKey = compareItems.map((p) => p.id).join(',');
  useEffect(() => {
    const ids = idsKey ? idsKey.split(',').map(Number) : [];
    if (ids.length < 2) {
      setData({ status: 'idle', rows: [], products: [], error: null });
      return undefined;
    }
    const controller = new AbortController();
    setData((d) => ({ ...d, status: 'loading', error: null }));
    catalogApi.getCompare(ids, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setData({ status: 'ready', rows: Array.isArray(res?.data?.rows) ? res.data.rows : [], products: res?.data?.products || [], error: null });
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setData((d) => ({ ...d, status: 'error', error: err }));
      });
    return () => controller.abort();
  }, [idsKey, attempt]);

  // Fresh price/condition from the API when available, stored card data otherwise.
  const items = useMemo(() => compareItems.map((p) => ({ ...p, ...(data.products.find((x) => x.id === p.id) || {}) })), [compareItems, data.products]);
  const rows = useMemo(() => markDifferences(data.rows), [data.rows]);
  const visible = filterRows(rows, differencesOnly);
  const groups = groupRows(visible);
  const cheapest = cheapestIndex(items);
  const currentType = compareItems[0]?.type || 'laptop';
  const addHref = `/products?type=${encodeURIComponent(currentType)}`;
  const cols = items.length + (items.length < maxItems ? 1 : 0);

  if (compareItems.length === 0) {
    return (
      <div className={styles.pageWrapper}>
        <AppBar tone="navy" style={{ '--header-bottom': '36px' }} title={t('compare.title', 'مقارنة الأجهزة')} showBack={true} showCart={true} />
        <Page className={styles.container}>
          <div className={styles.emptyBox}>
            <div className={styles.emptyIconCircle}><GitCompare size={44} className={styles.emptyIcon} aria-hidden="true" /></div>
            <h2 className={styles.emptyTitle}>{t('compare.emptyTitle', 'لا توجد أجهزة في المقارنة')}</h2>
            <p className={styles.emptyDesc}>
              {t('compare.emptyDesc', 'يمكنك اختيار حتى 3 أجهزة من المتجر لمقارنة مواصفاتها وأسعارها بدقة جنباً إلى جنب.')}
            </p>
            <Link to="/products" className={styles.browseBtn}>
              <span>{t('compare.browseProducts', 'تصفّح الأجهزة')}</span>
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
          </div>
        </Page>
      </div>
    );
  }

  const handleAddToCart = (product) => {
    addItem(product, 1);
    success({
      title: t('toast.addedToCartTitle', 'أُضيف إلى السلة'),
      detail: <LatinText>{product.name}</LatinText>,
      action: { label: t('toast.viewCartAction', 'عرض السلة'), onClick: () => { if (typeof window !== 'undefined') window.location.href = '/cart'; } },
      dedupeKey: `cart-${product.id}`,
    });
  };

  const err = data.error ? describeApiError(data.error, 'تعذر تحميل المقارنة. تحقق من الاتصال ثم أعد المحاولة.') : null;

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" style={{ '--header-bottom': '36px' }} title={t('compare.title', 'مقارنة الأجهزة')} showBack={true} showCart={true} />
      <Page className={styles.container}>
        <header className={styles.pageHeader}>
          <h1 className={styles.title}>{t('compare.title', 'مقارنة الأجهزة')}</h1>
          <p className={styles.subtitle}>{t('compare.subtitle', 'مقارنة المواصفات الفنية والأسعار جنبًا إلى جنب')}</p>
        </header>

        <div className={styles.controlsBar}>
          <label className={styles.diffToggleLabel}>
            <input type="checkbox" className={styles.toggleInput} checked={differencesOnly} onChange={(e) => setDifferencesOnly(e.target.checked)} />
            <span>{t('compare.differencesOnly', 'إظهار الفروق فقط')}</span>
          </label>
          <div className={styles.headerActions}>
            <button type="button" className={styles.clearBtn} onClick={clearCompare} aria-label="مسح كل أجهزة المقارنة">
              {t('compare.clearAll', 'مسح المقارنة')}
            </button>
            {compareItems.length < maxItems && (
              <Link to={addHref} className={styles.addMoreBtn}>
                <Plus size={15} aria-hidden="true" />
                <span>{t('compare.addDevice', 'إضافة جهاز')}</span>
              </Link>
            )}
          </div>
        </div>

        <div className={styles.tableWrapper} tabIndex={0} role="region" aria-label="جدول المقارنة">
          <table className={styles.compareTable}>
            <thead>
              <tr>
                <th scope="col" className={styles.specHeaderCell}>المواصفات</th>
                {items.map((item, idx) => {
                  const cond = getConditionLabel(item.condition);
                  const img = getProductImageUrl(item.thumb_url || item.primary_image || item.image?.card_path || item.image?.thumb_path || item.image?.path || item.image);
                  return (
                    <th key={item.id} scope="col" className={styles.productHeaderCell}>
                      <div className={styles.productHeaderCard}>
                        <button type="button" className={styles.removeBtn} onClick={() => removeFromCompare(item.id)}
                          aria-label={`إزالة ${item.name} من المقارنة`} title={t('compare.removeDevice', 'إزالة من المقارنة')}>
                          <X size={18} strokeWidth={2} aria-hidden="true" />
                        </button>
                        <div className={styles.thumbBox}>
                          <ProductImage src={img} alt={item.name} type={item.type || 'laptop'} className={styles.thumbImg} />
                        </div>
                        {cond ? <Tag tone="neutral">{cond}</Tag> : null}
                        <h3 className={styles.productName}>
                          <Link to={getProductUrl(item)} className={styles.productLink}><LatinText>{item.name}</LatinText></Link>
                        </h3>
                        <Money value={item.price_sdg} size="md" />
                        {idx === cheapest ? <Tag tone="success">{t('compare.lowestPrice', 'الأقل سعرًا')}</Tag> : null}
                        <button type="button" className={styles.addCartBtn} onClick={() => handleAddToCart(item)}
                          disabled={item.stock_status === 'out_of_stock'} aria-label={`إضافة ${item.name} إلى السلة`}>
                          <ShoppingCart size={15} aria-hidden="true" />
                          <span>{t('compare.addToCart', 'أضف للسلة')}</span>
                        </button>
                      </div>
                    </th>
                  );
                })}
                {compareItems.length < maxItems && (
                  <th scope="col" className={styles.emptySlotCell}>
                    <Link to={addHref} className={styles.addSlotCard} aria-label="إضافة جهاز آخر للمقارنة">
                      <span className={styles.addSlotIcon} aria-hidden="true">+</span>
                      <span className={styles.addSlotLabel}>{t('compare.addDevice', 'إضافة جهاز')}</span>
                    </Link>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {compareItems.length < 2 ? (
                <tr><td colSpan={cols + 1} className={styles.note}>أضف جهازًا آخر لعرض مقارنة المواصفات.</td></tr>
              ) : data.status === 'loading' || data.status === 'idle' ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} aria-hidden="true">
                    <td className={styles.specLabelCell}><Skeleton variant="text" width="70%" /></td>
                    {Array.from({ length: cols }).map((__, c) => <td key={c} className={styles.specValCell}><Skeleton variant="text" /></td>)}
                  </tr>
                ))
              ) : err ? (
                <tr><td colSpan={cols + 1}><ErrorState message={err.message} onRetry={() => setAttempt((n) => n + 1)} /></td></tr>
              ) : groups.length === 0 ? (
                <tr><td colSpan={cols + 1} className={styles.note}>{rows.length === 0 ? 'لا توجد مواصفات للمقارنة.' : 'جميع المواصفات متطابقة بين الأجهزة المختارة.'}</td></tr>
              ) : (
                groups.map((g) => (
                  <React.Fragment key={g.group}>
                    <tr><th scope="rowgroup" colSpan={cols + 1} className={styles.groupRow}>{GROUP_LABELS[g.group] || GROUP_LABELS.extra}</th></tr>
                    {g.rows.map((r) => (
                      <tr key={r.key} className={r.different ? styles.differRow : ''}>
                        <th scope="row" className={styles.specLabelCell}>
                          <span className={styles.labelWithTag}>
                            <span>{r.label}</span>
                            {r.different ? <Tag tone="primary">مختلف</Tag> : null}
                          </span>
                        </th>
                        {items.map((item, i) => (
                          <td key={item.id} className={styles.specValCell}>
                            {r.values[i] ? <LatinText>{r.values[i]}</LatinText> : <span aria-label="غير متوفر">—</span>}
                          </td>
                        ))}
                        {compareItems.length < maxItems && <td className={styles.specValCell}>—</td>}
                      </tr>
                    ))}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Page>
    </div>
  );
}
