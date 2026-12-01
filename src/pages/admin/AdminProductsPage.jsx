import { plural } from '../../utils/plural';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Edit,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  CheckSquare,
  Square,
  AlertTriangle,
  LayoutGrid,
  List as ListIcon,
  PackageX,
  RotateCcw,
} from 'lucide-react';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import { formatAed, formatSdg, resolveImageUrl, formatCondition } from '../../utils/formatters';
import { getProductUrl } from '../../utils/productUrl';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import ErrorState from '../../components/common/ErrorState';
import DataList from '../../components/admin/DataList';
import FilterBar from '../../components/admin/FilterBar';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Stepper from '../../components/admin/Stepper';
import Page from '../../components/common/Page';
import ProductImage from '../../components/common/ProductImage';
import EmptyState from '../../components/common/EmptyState';
import ExportFlow from '../../features/export/ExportFlow';
import InlinePrice from '../../features/products/InlinePrice';
import { PRODUCT_CSV_COLUMNS, parsePriceInput } from '../../features/products/productCsv';
import { reportExport } from '../../features/export/exportLogic';
import { undoStore, runSequential } from '../../features/undo/undoStore';
import { PRODUCT_STATUS_CHIPS, readStatusCounts, chipCount, RESTORE_PAYLOAD, REARCHIVE_PAYLOAD, isArchivedProduct } from '../../features/products/productStatus';
import { describeApiError } from '../../api/errorMapper';
import styles from './AdminProductsPage.module.css';
import l from './AdminProductsList.module.css';

const TABS = [
  { value: '', label: 'الكل', count: 'all' },
  { value: 'laptop', label: 'حواسيب', count: 'laptop' },
  { value: 'phone', label: 'هواتف', count: 'phone' },
  { value: 'accessory', label: 'ملحقات', count: 'accessory' },
];
const SORTS = [
  { value: '', label: 'الأحدث' },
  { value: 'oldest', label: 'الأقدم' },
  { value: 'price_asc', label: 'السعر: الأقل أولاً' },
  { value: 'price_desc', label: 'السعر: الأعلى أولاً' },
  { value: 'stock_asc', label: 'المخزون: الأقل أولاً' },
  { value: 'name', label: 'الاسم' },
];

/** Semantic status of a product row. */
function statusOf(p) {
  if (Number(p.is_draft) === 1 || p.is_draft === true) return 'draft';
  if (!(Number(p.is_active) === 1 || p.is_active === true)) return 'hidden';
  if (Number(p.stock_quantity) <= 0) return 'out';
  return 'published';
}
const STATUS_META = {
  published: ['منشور', l.pillPublished],
  draft: ['مسودة', l.pillDraft],
  hidden: ['مؤرشف', l.pillHidden],
  out: ['نفد', l.pillOut],
};
function StatusPill({ product }) {
  const [label, cls] = STATUS_META[statusOf(product)];
  return (
    <span className={`${l.pill} ${cls}`}>
      {label}
      {product.needs_review ? <span className={l.reviewDot} title="تحتاج مراجعة المواصفات" /> : null}
    </span>
  );
}

export default function AdminProductsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, error: toastError, apiError } = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [meta, setMeta] = useState({ page: 1, per_page: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Selected products for bulk actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkVisibility, setBulkVisibility] = useState(null); // true = publish, false = hide, null = closed

  // Single delete modal
  const [deleteDialog, setDeleteDialog] = useState({ open: false, product: null, loading: false });

  // Bulk delete modal
  const [bulkDeleteDialog, setBulkDeleteDialog] = useState(false);

  // Tab counts, view mode, bulk price, undo bar
  const [counts, setCounts] = useState(null);
  const [statusCounts, setStatusCounts] = useState(null); // meta.status_counts: published, draft, archived
  const [view, setView] = useState(() => {
    try { return window.localStorage.getItem('wex_admin_products_view') || 'list'; } catch { return 'list'; }
  });
  const [priceMode, setPriceMode] = useState(false);
  const [bulkPrice, setBulkPrice] = useState('');
  const [priceDialog, setPriceDialog] = useState(null); // { price } while the bulk price confirm is open


  // Read URL search params
  const searchQuery = searchParams.get('q') || '';
  const categoryFilter = searchParams.get('category_id') || '';
  const typeFilter = searchParams.get('type') || '';
  const brandFilter = searchParams.get('brand_id') || '';
  const conditionFilter = searchParams.get('condition') || '';
  const stockFilter = searchParams.get('stock') || '';
  const activeFilter = searchParams.get('is_active') || '';
  const statusFilter = searchParams.get('status') || '';
  const sortFilter = searchParams.get('sort') || '';
  const currentPage = Number(searchParams.get('page')) || 1;

  // Load Categories & Brands metadata
  useEffect(() => {
    let mounted = true;
    const fetchMeta = async () => {
      try {
        const [catsRes, brandsRes] = await Promise.all([
          adminApi.getCategories().catch(() => ({ data: [] })),
          adminApi.getBrands().catch(() => ({ data: [] })),
        ]);
        if (mounted) {
          setCategories(catsRes.data || []);
          setBrands(brandsRes.data || []);
        }
      } catch {
        // non-blocking
      }
    };
    fetchMeta();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch Products
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page: currentPage,
        per_page: 20,
      };
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (categoryFilter) params.category_id = categoryFilter;
      if (typeFilter) params.type = typeFilter;
      if (activeFilter !== '') params.is_active = activeFilter;
      if (brandFilter) params.brand_id = brandFilter;
      if (conditionFilter) params.condition = conditionFilter;
      if (sortFilter) params.sort = sortFilter;
      if (statusFilter === 'review') params.needs_review = 1;
      else if (statusFilter) params.status = statusFilter;
      if (stockFilter === 'out_of_stock') params.out_of_stock = 1;

      const res = await adminApi.getProducts(params);
      let items = res.data || [];

      // Remaining stock filters are applied to the loaded page only.
      if (stockFilter === 'in_stock') {
        items = items.filter((p) => p.stock_quantity > 0);
      } else if (stockFilter === 'low_stock') {
        items = items.filter((p) => p.stock_quantity === 1 || p.stock_quantity === 2);
      }

      setProducts(items);
      if (res.meta) {
        setMeta(res.meta);
        const sc = readStatusCounts(res.meta);
        if (sc) setStatusCounts(sc);
      }
    } catch (err) {
      setError(describeApiError(err, 'تعذر تحميل المنتجات. حاول مجدداً.').message);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, categoryFilter, typeFilter, activeFilter, conditionFilter, brandFilter, stockFilter, statusFilter, sortFilter, currentPage]);

  // Same filters as the list, 50 per page, used only by the explicit export flow.
  const fetchExportPage = async (page) => {
    const params = { page, per_page: 50 };
    if (searchQuery.trim()) params.q = searchQuery.trim();
    if (categoryFilter) params.category_id = categoryFilter;
    if (typeFilter) params.type = typeFilter;
    if (activeFilter !== '') params.is_active = activeFilter;
    if (brandFilter) params.brand_id = brandFilter;
    if (conditionFilter) params.condition = conditionFilter;
    if (sortFilter) params.sort = sortFilter;
    if (statusFilter === 'review') params.needs_review = 1;
    else if (statusFilter) params.status = statusFilter;
    if (stockFilter === 'out_of_stock') params.out_of_stock = 1;
    const res = await adminApi.getProducts(params);
    return { rows: res.data || [], hasMore: (res.meta?.page || page) < (res.meta?.total_pages || 0) };
  };

  const loadCounts = useCallback(() => {
    try {
      Promise.resolve(adminApi.getProductCounts?.()).then((r) => setCounts(r?.data || null)).catch(() => {});
    } catch { /* counts are optional */ }
  }, []);
  useEffect(() => { loadCounts(); }, [loadCounts]);

  const changeView = (v) => {
    setView(v);
    try { window.localStorage.setItem('wex_admin_products_view', v); } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchProducts();
    setSelectedIds([]); // a selection never survives a page or filter change
  }, [fetchProducts]);

  // Update query params helper
  const updateParam = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val !== undefined && val !== null && val !== '') {
      next.set(key, val);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next, { replace: key === 'q' || key === 'page' });
  };

  // Stock Quick Stepper Update
  // Stock steppers fire on every tap: show the value at once, write once after 500 ms (last value wins),
  // and keep ONE undo per burst that restores the value from before the burst (A29).
  const stockBurst = React.useRef(new Map()); // productId -> { before, timer }
  const handleStockChange = (productId, newQuantity) => {
    const row = products.find((p) => p.id === productId);
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, stock_quantity: newQuantity } : p)));
    const burst = stockBurst.current.get(productId) || { before: row ? Number(row.stock_quantity) : null, name: row?.name || '' };
    window.clearTimeout(burst.timer);
    burst.timer = window.setTimeout(async () => {
      stockBurst.current.delete(productId);
      if (burst.before === Number(newQuantity)) return;
      try {
        await adminApi.updateStock(productId, Number(newQuantity));
        success(adminAr.products.stockUpdated);
        if (burst.before !== null) showUndo(`مخزون «${burst.name}»`, () => adminApi.updateStock(productId, burst.before), `stock:${productId}`);
      } catch (err) {
        apiError(err, 'تعذر تحديث المخزون.');
        fetchProducts();
      }
    }, 500);
    stockBurst.current.set(productId, burst);
    return Promise.resolve();
  };

  // Toggle Active/Inactive
  const handleToggleActive = async (product) => {
    const nextStatus = Number(product.is_active) === 1 ? 0 : 1;
    try {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_active: nextStatus } : p))
      );
      await adminApi.updateProduct(product.id, { is_active: nextStatus });
      success(nextStatus === 1 ? 'تم تفعيل عرض الجهاز في المتجر' : 'تم إخفاء الجهاز من المتجر');
    } catch (err) {
      apiError(err, 'تعذر تعديل حالة العرض.');
      fetchProducts();
    }
  };

  // Restore an archived product (PATCH status=published). Undo hides it again.
  const handleRestoreArchived = async (product) => {
    try {
      await adminApi.updateProduct(product.id, RESTORE_PAYLOAD);
      setProducts((prev) => (statusFilter === 'archived' ? prev.filter((p) => p.id !== product.id) : prev.map((p) => (p.id === product.id ? { ...p, is_active: 1, is_draft: 0 } : p))));
      setStatusCounts((c) => (c ? { ...c, published: c.published + 1, archived: Math.max(0, c.archived - 1) } : c));
      showUndo(`استعادة «${product.name}»`, async () => {
        await adminApi.updateProduct(product.id, REARCHIVE_PAYLOAD);
        fetchProducts();
        loadCounts();
        return { failed: 0 };
      }, `restore:${product.id}`);
      success('تمت استعادة الجهاز ونُشر في المتجر.');
    } catch (err) {
      apiError(err, 'تعذر استعادة الجهاز.');
      fetchProducts();
    }
  };

  // Toggle Featured
  const handleToggleFeatured = async (product) => {
    const nextFeatured = Number(product.is_featured) === 1 ? 0 : 1;
    try {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_featured: nextFeatured } : p))
      );
      await adminApi.updateProduct(product.id, { is_featured: nextFeatured });
      success(nextFeatured === 1 ? 'تم تمييز الجهاز بالواجهة الرئيسية' : 'تم إلغاء تمييز الجهاز من الواجهة');
    } catch (err) {
      apiError(err, 'تعذر تعديل حالة التمييز.');
      fetchProducts();
    }
  };

  // Duplicate: opens the new-product form pre-filled with this product (nothing is created until saved).
  const handleDuplicateProduct = (product) => {
    navigate(`/admin/products/new?copy=${product.id}`);
  };

  // Mark out of stock (quick action)
  const handleMarkOut = async (product) => {
    await handleStockChange(product.id, 0);
    loadCounts();
  };

  // Every reversible change goes to the shared undo stack (survives navigation, cleared on logout).
  const showUndo = (label, run, key = null) => undoStore.push({ label, run, key });
  const restoreIds = (ids) => async () => {
    const r = await runSequential(ids, (pid) => adminApi.restoreProduct(pid));
    fetchProducts();
    loadCounts();
    return { failed: r.failed.length };
  };
  const reportPartial = (r, doneText) => {
    if (r.failed.length === 0) success(doneText);
    else apiError(r.failed[0].error, `تم تنفيذ ${r.ok.length} وتعذر تنفيذ ${r.failed.length}. راجع القائمة.`);
  };

  // Inline price (AED): saved on Enter or blur, undo restores the previous value.
  const handlePriceChange = async (product, raw) => {
    const price = parsePriceInput(raw);
    if (!price) return 'أدخل سعراً صحيحاً أكبر من صفر.';
    if (price === Number(product.price_aed)) return '';
    const prev = Number(product.price_aed);
    try {
      await adminApi.updateProduct(product.id, { price_aed: price });
      setProducts((rows) => rows.map((r) => (r.id === product.id ? { ...r, price_aed: price, price_sdg: undefined } : r)));
      showUndo(`سعر «${product.name}»`, () => adminApi.updateProduct(product.id, { price_aed: prev }), `price:${product.id}`);
      return '';
    } catch (err) {
      return describeApiError(err, 'تعذر حفظ السعر.').message;
    }
  };

  // Step 1: validate and open the confirm (count + price). Nothing is written yet.
  const handleBulkPrice = () => {
    const price = parsePriceInput(bulkPrice);
    if (!price) {
      toastError('أدخل سعراً صحيحاً أكبر من صفر');
      return;
    }
    setPriceDialog({ price });
  };

  // Step 2: sequential writes, per-item result, undo restores the previous prices of the succeeded rows.
  const confirmBulkPrice = async () => {
    const { price } = priceDialog;
    const rows = products.filter((p) => selectedIds.includes(p.id));
    const previous = Object.fromEntries(rows.map((p) => [p.id, Number(p.price_aed)]));
    setBulkProcessing(true);
    const r = await runSequential(rows, (p) => adminApi.updateProduct(p.id, { price_aed: price }));
    setBulkProcessing(false);
    reportPartial(r, 'تم تحديث سعر المنتجات المحددة');
    if (r.ok.length) {
      showUndo(`سعر ${r.ok.length} منتجات`, async () => {
        const u = await runSequential(r.ok, (p) => adminApi.updateProduct(p.id, { price_aed: previous[p.id] }));
        fetchProducts();
        return { failed: u.failed.length };
      });
    }
    setPriceDialog(null);
    setSelectedIds([]);
    setPriceMode(false);
    setBulkPrice('');
    fetchProducts();
  };

  // Delete Product Confirmed
  const handleDeleteConfirm = async () => {
    if (!deleteDialog.product) return;
    try {
      setDeleteDialog((prev) => ({ ...prev, loading: true }));
      await adminApi.deleteProduct(deleteDialog.product.id);
      showUndo(`أرشفة «${deleteDialog.product.name}»`, restoreIds([deleteDialog.product.id]));
      setDeleteDialog({ open: false, product: null, loading: false });
      setSelectedIds((prev) => prev.filter((id) => id !== deleteDialog.product.id));
      fetchProducts();
      loadCounts();
    } catch (err) {
      apiError(err, 'تعذرت أرشفة المنتج.');
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  // Bulk Actions
  const handleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(products.map((p) => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkVisibility = async () => {
    const activeState = bulkVisibility;
    const rows = products.filter((p) => selectedIds.includes(p.id));
    const was = Object.fromEntries(rows.map((p) => [p.id, Number(p.is_active) === 1 ? 1 : 0]));
    setBulkProcessing(true);
    const r = await runSequential(rows, (p) => adminApi.updateProduct(p.id, { is_active: activeState ? 1 : 0 }));
    setBulkProcessing(false);
    reportPartial(r, activeState ? 'تم نشر الأجهزة المحددة' : 'تم إخفاء الأجهزة المحددة');
    if (r.ok.length) {
      showUndo(activeState ? `نشر ${r.ok.length} أجهزة` : `إخفاء ${r.ok.length} أجهزة`, async () => {
        const u = await runSequential(r.ok, (p) => adminApi.updateProduct(p.id, { is_active: was[p.id] }));
        fetchProducts();
        return { failed: u.failed.length };
      });
    }
    setSelectedIds([]);
    setBulkVisibility(null);
    fetchProducts();
    loadCounts();
  };

  const handleBulkDeleteConfirm = async () => {
    setBulkProcessing(true);
    const r = await runSequential(selectedIds, (id) => adminApi.deleteProduct(id));
    setBulkProcessing(false);
    reportPartial(r, 'تمت الأرشفة.');
    if (r.ok.length) showUndo(`أرشفة ${r.ok.length} منتجات`, restoreIds(r.ok));
    setSelectedIds([]);
    setBulkDeleteDialog(false);
    fetchProducts();
    loadCounts();
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (categoryFilter) count++;
    if (typeFilter) count++;
    if (brandFilter) count++;
    if (conditionFilter) count++;
    if (stockFilter) count++;
    if (activeFilter !== '') count++;
    return count;
  }, [categoryFilter, typeFilter, brandFilter, conditionFilter, stockFilter, activeFilter]);

  const handleClearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  // Define Table Columns for DataList
  const allSelected = products.length > 0 && selectedIds.length === products.length;

  const columns = [
    {
      key: 'select',
      hideOnMobile: true,
      label: (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            handleSelectAll(!allSelected);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSelectAll(!allSelected);
            }
          }}
          aria-label={allSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
          style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
        >
          {allSelected ? <CheckSquare size={18} color="var(--color-primary)" /> : <Square size={18} />}
        </span>
      ),
      width: '44px',
      render: (p) => {
        const isChecked = selectedIds.includes(p.id);
        return (
          <input
            type="checkbox"
            className={styles.checkboxInput}
            checked={isChecked}
            onChange={() => handleToggleSelectOne(p.id)}
            aria-label={`تحديد ${p.name}`}
          />
        );
      },
    },
    {
      key: 'name',
      label: 'الجهاز',
      isPrimary: true,
      render: (p) => {
        const thumb = resolveImageUrl(
          p.image?.thumb_path || p.thumb_url || p.primary_image || p.image_path || (p.images && p.images[0]?.thumb_path)
        );
        return (
          <div className={styles.productPrimary}>
            <ProductImage
              src={thumb}
              alt={p.name}
              type={p.type || 'laptop'}
              className={styles.productThumb}
            />
            <div className={styles.productInfo}>
              <Link to={`/admin/products/${p.id}/edit`} className={styles.productTitle}>
                {p.name}
              </Link>
              <div className={styles.productMeta}>
                <span>{p.brand_name || p.brand?.name || '—'}</span>
                <span>·</span>
                <span>{formatCondition(p.condition)}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'price',
      label: 'السعر',
      render: (p) => (
        <div className={styles.priceCol}>
          <div className={styles.priceAed}>
            <InlinePrice value={p.price_aed} label={`سعر ${p.name} (د.إ)`} display={formatAed(p.price_aed)} onSave={(v) => handlePriceChange(p, v)} />
            {p.compare_at_price ? <s style={{ opacity: 0.6, fontSize: 12 }}>{formatAed(p.compare_at_price)}</s> : null}
            <span className={styles.adminBadge}>للإدارة فقط</span>
          </div>
          <div className={styles.priceSdg}>
            {p.price_sdg ? formatSdg(p.price_sdg) : '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'stock',
      label: 'المخزون',
      render: (p) => (
        <div className={styles.stockCol}>
          <Stepper
            value={p.stock_quantity}
            min={0}
            size="sm"
            onChange={(newVal) => handleStockChange(p.id, newVal)}
            ariaLabel={`تعديل مخزون ${p.name}`}
          />
          {p.stock_quantity <= 0 ? (
            <span className={styles.outOfStockAlert}>نفد</span>
          ) : p.stock_quantity <= 2 ? (
            <span className={styles.lowStockAlert}>منخفض</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'الحالة',
      isStatus: true,
      render: (p) => <StatusPill product={p} />,
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      isActions: true,
      render: (p) => (
        <div className={styles.rowActions}>
          <Link
            to={`/admin/products/${p.id}/edit`}
            className={styles.actionIconBtn}
            title="تعديل الجهاز"
            aria-label="تعديل الجهاز"
          >
            <Edit size={14} />
          </Link>
          {isArchivedProduct(p) ? (
            <button
              type="button"
              className={styles.actionIconBtn}
              onClick={() => handleRestoreArchived(p)}
              title="استعادة ونشر"
              aria-label={`استعادة ونشر ${p.name}`}
            >
              <RotateCcw size={14} />
            </button>
          ) : null}
          <button
            type="button"
            className={styles.actionIconBtn}
            onClick={() => handleToggleActive(p)}
            title={Number(p.is_active) === 1 ? 'إخفاء من المتجر' : 'إظهار في المتجر'}
            aria-label={Number(p.is_active) === 1 ? 'إخفاء من المتجر' : 'إظهار في المتجر'}
          >
            {Number(p.is_active) === 1 ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
          <button
            type="button"
            className={styles.actionIconBtn}
            onClick={() => handleMarkOut(p)}
            title="تحديد كنفد"
            aria-label="تحديد كنفد"
          >
            <PackageX size={14} />
          </button>
          <button
            type="button"
            className={styles.actionIconBtn}
            onClick={() => handleDuplicateProduct(p)}
            title={adminAr.products.duplicate}
            aria-label={adminAr.products.duplicate}
          >
            <Copy size={14} />
          </button>
          <Link
            to={getProductUrl(p)}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.actionIconBtn}
            title="معاينة في المتجر"
            aria-label="معاينة في المتجر"
          >
            <ExternalLink size={14} />
          </Link>
          <button
            type="button"
            className={`${styles.actionIconBtn} ${styles.actionIconBtnDanger}`}
            onClick={() => setDeleteDialog({ open: true, product: p, loading: false })}
            title="حذف الجهاز"
            aria-label="حذف الجهاز"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  const renderProductMobileCard = (p) => {
    const thumb = resolveImageUrl(
      p.image?.thumb_path || p.thumb_url || p.primary_image || p.image_path || (p.images && p.images[0]?.thumb_path)
    );
    const isActive = Number(p.is_active) === 1;
    const isFeatured = Number(p.is_featured) === 1;
    const isSelected = selectedIds.includes(p.id);

    return (
      <div className={styles.mobileCard}>
        {/* Header row: Checkbox, Thumbnail, Title/Meta, Status Chip */}
        <div className={styles.mobileCardHeader}>
          <label className={styles.mobileSelectTouch} aria-label={`تحديد ${p.name}`}>
            <input
              type="checkbox"
              className={styles.checkboxInput}
              checked={isSelected}
              onChange={() => handleToggleSelectOne(p.id)}
            />
          </label>

          <ProductImage
            src={thumb}
            alt={p.name}
            type={p.type || 'laptop'}
            className={styles.mobileThumb}
          />

          <div className={styles.mobileInfo}>
            <Link to={`/admin/products/${p.id}/edit`} className={styles.mobileTitle}>
              {p.name}
            </Link>
            <div className={styles.mobileMeta}>
              {(p.brand_name || p.brand?.name) ? (
                <>
                  <span className={styles.mobileBrand}>{p.brand_name || p.brand?.name}</span>
                  <span aria-hidden="true">·</span>
                </>
              ) : null}
              <span>{formatCondition(p.condition)}</span>
            </div>
          </div>

          <div className={styles.mobileStatusChip}>
            <StatusPill product={p} />
          </div>
        </div>

        {/* Key-Value Rows: Price SDG, Price AED, Stock with Stepper */}
        <div className={styles.mobileKeyValues}>
          <div className={styles.mobileKvRow}>
            <span className={styles.mobileKvLabel}>السعر (ج.س):</span>
            <span className={styles.mobileKvValueSdg}>{p.price_sdg ? formatSdg(p.price_sdg) : '—'}</span>
          </div>

          <div className={styles.mobileKvRow}>
            <span className={styles.mobileKvLabel}>
              السعر (د.إ) <span className={styles.adminOnlyTag}>(للإدارة)</span>:
            </span>
            <span className={styles.mobileKvValueAed}>{formatAed(p.price_aed)}</span>
          </div>

          <div className={styles.mobileKvRow}>
            <span className={styles.mobileKvLabel}>المخزون المتوفر:</span>
            <div className={styles.mobileStockWrapper}>
              <Stepper
                value={p.stock_quantity}
                min={0}
                size="sm"
                onChange={(newVal) => handleStockChange(p.id, newVal)}
                ariaLabel={`تعديل مخزون ${p.name}`}
              />
              {p.stock_quantity <= 0 ? (
                <span className={styles.outOfStockAlert}>نفد</span>
              ) : p.stock_quantity <= 2 ? (
                <span className={styles.lowStockAlert}>
                  <AlertTriangle size={12} className={styles.lowStockIcon} aria-hidden="true" />
                  <span>منخفض ({p.stock_quantity})</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Two Labeled Toggle Rows: Store active, Homepage featured */}
        <div className={styles.mobileTogglesGroup}>
          <label className={styles.mobileToggleRow}>
            <input
              type="checkbox"
              className={styles.checkboxInput}
              checked={isActive}
              onChange={() => handleToggleActive(p)}
            />
            <span className={styles.toggleLabelText}>معروض للبيع في المتجر (نشط)</span>
          </label>

          <label className={styles.mobileToggleRow}>
            <input
              type="checkbox"
              className={styles.checkboxInput}
              checked={isFeatured}
              onChange={() => handleToggleFeatured(p)}
            />
            <span className={styles.toggleLabelText}>معروض في الصفحة الرئيسية</span>
          </label>
        </div>

        {/* Actions Row */}
        <div className={styles.mobileActionsRow}>
          <Link
            to={`/admin/products/${p.id}/edit`}
            className={styles.mobileActionBtn}
            title="تعديل الجهاز"
            aria-label="تعديل الجهاز"
          >
            <Edit size={16} />
            <span>تعديل</span>
          </Link>
          {isArchivedProduct(p) ? (
            <button
              type="button"
              className={styles.mobileActionBtn}
              onClick={() => handleRestoreArchived(p)}
              aria-label={`استعادة ونشر ${p.name}`}
            >
              <RotateCcw size={16} />
              <span>استعادة</span>
            </button>
          ) : null}
          <button
            type="button"
            className={styles.mobileActionBtn}
            onClick={() => handleDuplicateProduct(p)}
            title="نسخ الجهاز"
            aria-label="نسخ الجهاز"
          >
            <Copy size={16} />
            <span>نسخ</span>
          </button>
          <Link
            to={getProductUrl(p)}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.mobileActionBtn}
            title="معاينة في المتجر"
            aria-label="معاينة في المتجر"
          >
            <ExternalLink size={16} />
            <span>معاينة</span>
          </Link>
          <button
            type="button"
            className={`${styles.mobileActionBtn} ${styles.mobileActionBtnDanger}`}
            onClick={() => setDeleteDialog({ open: true, product: p, loading: false })}
            title="حذف الجهاز"
            aria-label="حذف الجهاز"
          >
            <Trash2 size={16} />
            <span>حذف</span>
          </button>
        </div>
      </div>
    );
  };

  const renderGridCard = (p) => {
    const thumb = resolveImageUrl(p.image?.thumb_path || p.thumb_url || p.primary_image || p.image_path);
    return (
      <div key={p.id} className={l.gridCard}>
        <label className={l.gridSelect} aria-label={`تحديد ${p.name}`}>
          <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => handleToggleSelectOne(p.id)} />
        </label>
        <Link to={`/admin/products/${p.id}/edit`} className={l.gridThumbLink}>
          <ProductImage src={thumb} alt={p.name} type={p.type || 'laptop'} className={l.gridThumb} />
        </Link>
        <div className={l.gridBody}>
          <Link to={`/admin/products/${p.id}/edit`} className={l.gridTitle}>{p.name}</Link>
          <div className={l.gridMeta}>
            <span className={l.gridPrice}>{p.price_sdg ? formatSdg(p.price_sdg) : '—'}</span>
            <StatusPill product={p} />
          </div>
          <span className={l.gridStock}>المخزون: {p.stock_quantity}</span>
        </div>
        <div className={l.gridActions}>
          <button type="button" className={styles.actionIconBtn} onClick={() => handleToggleActive(p)} aria-label={Number(p.is_active) === 1 ? 'إخفاء من المتجر' : 'إظهار في المتجر'}>
            {Number(p.is_active) === 1 ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
          <button type="button" className={styles.actionIconBtn} onClick={() => handleMarkOut(p)} aria-label="تحديد كنفد"><PackageX size={16} /></button>
          <button type="button" className={styles.actionIconBtn} onClick={() => handleDuplicateProduct(p)} aria-label="نسخ المنتج"><Copy size={16} /></button>
          <Link to={`/admin/products/${p.id}/edit`} className={styles.actionIconBtn} aria-label="تعديل الجهاز"><Edit size={16} /></Link>
        </div>
      </div>
    );
  };

  // Allowlisted filters for the export audit entry (q is recorded as search=true server-side).
  const exportAudit = {
    ...(statusFilter && statusFilter !== 'review' ? { status: statusFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
    ...(categoryFilter ? { category: categoryFilter } : {}),
    ...(brandFilter ? { brand: brandFilter } : {}),
    ...(activeFilter !== '' ? { is_active: activeFilter } : {}),
    ...(stockFilter ? { stock: stockFilter } : {}),
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
  };

  const hasFilters = Boolean(searchQuery || typeFilter || statusFilter || activeFiltersCount);

  return (
    <Page className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.titleInfo}>
          <h1 className={styles.title}>{adminAr.products.title}</h1>
          <p className={styles.subtitle}>{adminAr.products.subtitle}</p>
        </div>
        <div className={styles.addNewBtnWrapper}>
          <ExportFlow
            columns={PRODUCT_CSV_COLUMNS}
            filename="wex-products"
            loadedRows={products}
            total={stockFilter === 'in_stock' || stockFilter === 'low_stock' ? null : meta.total}
            pageSize={50}
            keyOf={(p) => p.id}
            onExported={(n) => reportExport(adminApi.logExport, 'products', n, exportAudit, (e) => apiError(e, 'تم التصدير لكن تعذر تسجيله في سجل العمليات.'))}
            fetchPage={stockFilter === 'in_stock' || stockFilter === 'low_stock' ? undefined : fetchExportPage}
          />
          <Link to="/admin/products/new">
            <Button variant="primary" size="md" fullWidth>
              <Plus size={16} />
              <span>{adminAr.products.addNew}</span>
            </Button>
          </Link>
        </div>
      </header>

      {/* Decorative Ribbon */}
      <div className={styles.titleDivider} aria-hidden="true" />

      {/* Category tabs with counts */}
      <div className={l.tabs} role="tablist" aria-label="تصنيف المنتجات">
        {TABS.map((t) => (
          <button
            key={t.value || 'all'}
            type="button"
            role="tab"
            aria-selected={typeFilter === t.value}
            className={`${l.tab} ${typeFilter === t.value ? l.tabActive : ''}`}
            onClick={() => updateParam('type', t.value)}
          >
            <span>{t.label}</span>
            {counts ? <span className={l.tabCount}>{counts[t.count] ?? 0}</span> : null}
          </button>
        ))}
        <div className={l.viewToggle} role="group" aria-label="طريقة العرض">
          <button type="button" className={`${l.viewBtn} ${view === 'list' ? l.viewBtnOn : ''}`} onClick={() => changeView('list')} aria-label="عرض قائمة" aria-pressed={view === 'list'}><ListIcon size={16} /></button>
          <button type="button" className={`${l.viewBtn} ${view === 'grid' ? l.viewBtnOn : ''}`} onClick={() => changeView('grid')} aria-label="عرض شبكة" aria-pressed={view === 'grid'}><LayoutGrid size={16} /></button>
        </div>
      </div>

      {/* Status chips */}
      <div className={l.chipsRow} role="group" aria-label="حالة المنتج">
        {PRODUCT_STATUS_CHIPS.map((c) => {
          const n = chipCount(c, statusCounts, counts);
          return (
          <button
            key={c.value || 'all'}
            type="button"
            className={`${l.statusChip} ${statusFilter === c.value ? l.statusChipOn : ''}`}
            onClick={() => updateParam('status', c.value)}
          >
            {c.label}
            {n ? <span className={l.chipCount}>{n}</span> : null}
          </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <FilterBar
        search={searchQuery}
        onSearchChange={(val) => updateParam('q', val)}
        searchPlaceholder={adminAr.products.searchPlaceholder}
        filterCount={activeFiltersCount}
        onClearFilters={handleClearFilters}
      >
        <Select
          label="القسم"
          value={categoryFilter}
          onChange={(e) => updateParam('category_id', e.target.value)}
          options={[
            { value: '', label: adminAr.products.allCategories },
            ...categories.map((c) => ({ value: String(c.id), label: c.name_ar || c.name })),
          ]}
        />
        <Select
          label="الترتيب"
          value={sortFilter}
          onChange={(e) => updateParam('sort', e.target.value)}
          options={SORTS}
        />
        <Select
          label="الماركة"
          value={brandFilter}
          onChange={(e) => updateParam('brand_id', e.target.value)}
          options={[
            { value: '', label: adminAr.products.allBrands },
            ...brands.map((b) => ({ value: String(b.id), label: b.name })),
          ]}
        />
        <Select
          label="الحالة"
          value={conditionFilter}
          onChange={(e) => updateParam('condition', e.target.value)}
          options={[
            { value: '', label: adminAr.products.allConditions },
            { value: 'new', label: 'جديد' },
            { value: 'used_imported', label: 'مستعمل مستورد' },
            { value: 'refurbished', label: 'مجدّد' },
          ]}
        />
        <Select
          label="المخزون"
          value={stockFilter}
          onChange={(e) => updateParam('stock', e.target.value)}
          options={[
            { value: '', label: adminAr.products.stockAll },
            { value: 'in_stock', label: adminAr.products.stockInStock },
            { value: 'low_stock', label: adminAr.products.stockLow },
            { value: 'out_of_stock', label: adminAr.products.stockOut },
          ]}
        />
        <Select
          label="حالة العرض"
          value={activeFilter}
          onChange={(e) => updateParam('is_active', e.target.value)}
          options={[
            { value: '', label: 'كافة الحالات' },
            { value: '1', label: adminAr.products.activeLabel },
            { value: '0', label: adminAr.products.inactiveLabel },
          ]}
        />
      </FilterBar>

      {/* Bulk Actions Toolbar (Visible when 1 or more items selected) */}
      {selectedIds.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="الإجراءات الجماعية">
          <div className={styles.bulkInfo}>
            <span>{adminAr.products.selectedCount.replace('{count}', selectedIds.length)}</span>
          </div>
          <div className={styles.bulkActions}>
            <Button
              variant="outline"
              size="sm"
              loading={bulkProcessing}
              onClick={() => setBulkVisibility(true)}
            >
              <Eye size={14} />
              <span>{adminAr.products.bulkActivate}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={bulkProcessing}
              onClick={() => setBulkVisibility(false)}
            >
              <EyeOff size={14} />
              <span>{adminAr.products.bulkDeactivate}</span>
            </Button>
            {priceMode ? (
              <span className={l.bulkPrice}>
                <input
                  className={l.bulkPriceInput}
                  inputMode="numeric"
                  dir="ltr"
                  value={bulkPrice}
                  onChange={(e) => setBulkPrice(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="السعر (د.إ)"
                  aria-label="السعر الجديد (د.إ)"
                />
                <Button variant="primary" size="sm" loading={bulkProcessing} onClick={handleBulkPrice}>تطبيق</Button>
              </span>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setPriceMode(true)}>
                <span>تغيير السعر</span>
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              loading={bulkProcessing}
              onClick={() => setBulkDeleteDialog(true)}
            >
              <Trash2 size={14} />
              <span>{adminAr.products.bulkDelete}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              إلغاء التحديد
            </Button>
          </div>
        </div>
      )}

      {/* Responsive Products DataList or ErrorState */}
      {error && !loading ? (
        <ErrorState message={error} onRetry={fetchProducts} />
      ) : !loading && products.length === 0 && !hasFilters ? (
        <EmptyState
          title="لا توجد منتجات بعد"
          description="ابدأ بإضافة أول جهاز إلى المتجر."
          action={(
            <Link to="/admin/products/new">
              <Button variant="primary" size="md"><Plus size={16} /><span>أضف أول منتج</span></Button>
            </Link>
          )}
        />
      ) : view === 'grid' && !loading ? (
        products.length === 0 ? (
          <EmptyState title="لا توجد نتائج مطابقة" description="جرّب تغيير الفلاتر أو البحث." />
        ) : (
          <>
            <div className={l.grid}>{products.map(renderGridCard)}</div>
            {meta.total_pages > 1 ? (
              <nav className={l.gridPager} aria-label="صفحات المنتجات">
                <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => updateParam('page', meta.page - 1)}>السابق</Button>
                <span aria-live="polite">{meta.page} من {meta.total_pages}</span>
                <Button variant="outline" size="sm" disabled={meta.page >= meta.total_pages} onClick={() => updateParam('page', meta.page + 1)}>التالي</Button>
              </nav>
            ) : null}
          </>
        )
      ) : (
        <DataList
          columns={columns}
          data={products}
          loading={loading}
          mobileCardRender={renderProductMobileCard}
          emptyMessage="لم يتم العثور على أجهزة مطابقة لمعايير البحث"
          pagination={
            meta.total_pages > 1
              ? {
                  page: meta.page,
                  totalPages: meta.total_pages,
                  totalItems: meta.total,
                  onPageChange: (newPage) => updateParam('page', newPage),
                }
              : null
          }
        />
      )}

      {/* Single Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, product: null, loading: false })}
        onConfirm={handleDeleteConfirm}
        title="أرشفة الجهاز"
        message={`سيُخفى «${deleteDialog.product?.name}» من المتجر وتُنقل بياناته إلى الأرشيف. يمكنك التراجع فوراً بعد الأرشفة.`}
        confirmText="أرشفة"
        variant="danger"
        loading={deleteDialog.loading}
      />

      {/* Bulk price confirmation */}
      <ConfirmDialog
        isOpen={Boolean(priceDialog)}
        onClose={() => setPriceDialog(null)}
        onConfirm={confirmBulkPrice}
        title="تغيير سعر الأجهزة المحددة"
        message={`سيصبح سعر ${plural('جهاز', selectedIds.length)} ${priceDialog ? new Intl.NumberFormat('en-US').format(priceDialog.price) : ''} د.إ لكل جهاز، وتتغير أسعار المتجر (ج.س) تبعاً لسعر الصرف. يمكنك التراجع بعد التطبيق.`}
        confirmText="تطبيق السعر"
        variant="warning"
        loading={bulkProcessing}
      />

      {/* Bulk publish / hide confirmation */}
      <ConfirmDialog
        isOpen={bulkVisibility !== null}
        onClose={() => setBulkVisibility(null)}
        onConfirm={handleBulkVisibility}
        title={bulkVisibility ? 'نشر الأجهزة المحددة' : 'إخفاء الأجهزة المحددة'}
        message={bulkVisibility ? `ستظهر ${plural('جهاز', selectedIds.length)} في المتجر فوراً.` : `ستختفي ${plural('جهاز', selectedIds.length)} من المتجر. يمكنك التراجع بعد الإخفاء.`}
        confirmText={bulkVisibility ? 'نشر' : 'إخفاء'}
        variant={bulkVisibility ? 'info' : 'danger'}
        loading={bulkProcessing}
      />

      {/* Bulk Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={bulkDeleteDialog}
        onClose={() => setBulkDeleteDialog(false)}
        onConfirm={handleBulkDeleteConfirm}
        title="أرشفة المنتجات المحددة"
        message={`ستُخفى ${plural('جهاز', selectedIds.length)} من المتجر. يمكنك التراجع فوراً بعد الأرشفة.`}
        confirmText="أرشفة الكل"
        variant="danger"
        loading={bulkProcessing}
      />
    </Page>
  );
}
