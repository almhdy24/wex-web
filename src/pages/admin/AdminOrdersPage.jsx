import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw, Truck, Store, ExternalLink, Download } from 'lucide-react';
import { describeApiError } from '../../api/errorMapper';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import ExportFlow from '../../features/export/ExportFlow';
import { dashboardCache } from '../../features/dashboard/sharedDashboard';
import { buildCsv, downloadCsv } from '../../utils/csv';
import { ORDER_CSV_COLUMNS } from '../../features/orders/orderCsv';
import { reportExport } from '../../features/export/exportLogic';
import { DEFAULT_REVIEW_SLA_HOURS } from '../../features/dashboard/dashboardLogic';
import {
  buildOrdersQuery, readCursorPage, appendRows, exportFilters, countActiveFilters, validateDateRange, normalizeSla,
  ORDERS_EXPORT_LIMIT,
} from '../../features/orders/orderQuery';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import { formatSdg } from '../../utils/formatters';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Input from '../../components/common/Input';
import DataList from '../../components/admin/DataList';
import FilterBar from '../../components/admin/FilterBar';
import StatusChip from '../../components/admin/StatusChip';
import Page from '../../components/common/Page';
import OrderNumber from '../../components/common/OrderNumber';
import OrderDate from '../../components/common/OrderDate';
import styles from './AdminOrdersPage.module.css';

const STATUS_FILTERS = [
  { key: '', label: 'الكل' },
  { key: 'pending_payment', label: 'في انتظار التحويل البنكي' },
  { key: 'payment_review', label: 'قيد المراجعة' },
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'ready_for_pickup', label: 'جاهز للاستلام' },
  { key: 'out_for_delivery', label: 'خرج للتوصيل' },
  { key: 'completed', label: 'تم التسليم' },
  { key: 'cancelled', label: 'ملغي' },
  { key: 'expired', label: 'منتهي الصلاحية' },
];

export default function AdminOrdersPage() {
  const navigate = useNavigate();
  const { apiError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState([]);
  const [paging, setPaging] = useState({ nextCursor: null, hasMore: false, total: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [selectedOrderNumbers, setSelectedOrderNumbers] = useState([]);

  // Filter state synced with the URL. Every filter is applied by the server (API 1.11).
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [deliveryType, setDeliveryType] = useState(searchParams.get('delivery_type') || '');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [datePreset, setDatePreset] = useState(searchParams.get('date') || '');
  const [dateFrom, setDateFrom] = useState(searchParams.get('date_from') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('date_to') || '');
  const [hasCoupon, setHasCoupon] = useState(searchParams.get('has_coupon') || '');
  // Dashboard deep links: lock=soon (lock_before), sla=over (sla_hours from settings).
  const lock = searchParams.get('lock') || '';
  const sla = searchParams.get('sla') || '';
  const [slaHours, setSlaHours] = useState(null);
  const [slaReady, setSlaReady] = useState(!sla);
  const dateError = validateDateRange(dateFrom, dateTo);

  // Status counts from the dashboard payload for the filter chips
  const [statusCounts, setStatusCounts] = useState({});

  const loadCounts = useCallback(() => {
    dashboardCache.get().then((res) => {
      if (res.data?.orders_by_status) setStatusCounts(res.data.orders_by_status);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    loadCounts();
    if (sla) {
      adminApi.getSettings()
        .then((r) => setSlaHours(normalizeSla(r?.data?.review_sla_hours) || DEFAULT_REVIEW_SLA_HOURS))
        .catch(() => setSlaHours(DEFAULT_REVIEW_SLA_HOURS))
        .finally(() => setSlaReady(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filters = useMemo(
    () => ({ status, deliveryType, search, datePreset, dateFrom, dateTo, lock, sla, slaHours, hasCoupon }),
    [status, deliveryType, search, datePreset, dateFrom, dateTo, lock, sla, slaHours, hasCoupon]
  );

  const seqRef = useRef(0);
  const fetchOrders = useCallback(async ({ silent = false, cursor = '' } = {}) => {
    if (dateError || !slaReady) return;
    const seq = ++seqRef.current; // the newest request wins (A14)
    const more = Boolean(cursor);
    if (more) setLoadingMore(true);
    else if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getOrders(buildOrdersQuery({ ...filters, cursor }));
      if (seq !== seqRef.current) return;
      const page = readCursorPage(res);
      setOrders((prev) => (more ? appendRows(prev, page.rows) : page.rows));
      if (!more) setSelectedOrderNumbers([]); // a new filter or refresh starts a new selection
      setPaging({ nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });

      const next = {};
      if (status) next.status = status;
      if (deliveryType) next.delivery_type = deliveryType;
      if (search.trim()) next.q = search.trim();
      if (datePreset && !dateFrom && !dateTo) next.date = datePreset;
      if (dateFrom) next.date_from = dateFrom;
      if (dateTo) next.date_to = dateTo;
      if (hasCoupon) next.has_coupon = hasCoupon;
      if (lock) next.lock = lock;
      if (sla) next.sla = sla;
      setSearchParams(next, { replace: true });
    } catch (err) {
      if (seq !== seqRef.current) return;
      setError(describeApiError(err, 'تعذر تحميل الطلبات. حاول مجدداً.'));
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [filters, dateError, slaReady, status, deliveryType, search, datePreset, dateFrom, dateTo, hasCoupon, lock, sla, setSearchParams]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // No polling: refresh on focus, at most once a minute. Refresh reloads the first page.
  useFocusRefresh(() => { fetchOrders({ silent: true }); loadCounts(); });

  const handleStatusFilterChange = (newStatus) => {
    setStatus(newStatus);
    // The dashboard-only filters belong to the tile that set them; a tab change starts a plain list.
    if (lock || sla) setSearchParams({ ...(newStatus ? { status: newStatus } : {}) }, { replace: true });
  };

  const handleClearFilters = () => {
    setStatus('');
    setDeliveryType('');
    setSearch('');
    setDatePreset('');
    setDateFrom('');
    setDateTo('');
    setHasCoupon('');
    setSearchParams({}, { replace: true });
  };

  const activeFiltersCount = countActiveFilters({ status, deliveryType, search, datePreset, dateFrom, dateTo, lock, sla, hasCoupon });

  const allSelected = orders.length > 0 && selectedOrderNumbers.length === orders.length;

  // Audit entry per export; failures only toast (the file is already saved).
  const auditExport = (rowCount) => {
    reportExport(adminApi.logExport, 'orders', rowCount, exportFilters(filters), (e) => apiError(e, 'تم التصدير لكن تعذر تسجيله في سجل العمليات.'));
  };

  const handleBulkExport = () => {
    if (selectedOrderNumbers.length === 0) return;
    const selectedOrders = orders.filter((o) => selectedOrderNumbers.includes(o.order_number));
    downloadCsv(`wex-orders-selected-${new Date().toISOString().slice(0, 10)}.csv`, buildCsv(ORDER_CSV_COLUMNS, selectedOrders));
    auditExport(selectedOrders.length);
  };

  // Cursor export: each call continues from the previous cursor (collectPages passes it back).
  const fetchExportPage = async (_p, cursor) => {
    const res = await adminApi.getOrders(buildOrdersQuery({ ...filters, cursor: cursor || '', limit: ORDERS_EXPORT_LIMIT }));
    const page = readCursorPage(res);
    return { rows: page.rows, hasMore: page.hasMore, nextCursor: page.nextCursor };
  };

  // Columns definition for DataList
  const columns = [
    {
      key: 'select',
      isSelect: true,
      label: (
        <label className={styles.checkLabel}>
          <input
            type="checkbox"
            checked={allSelected}
            onChange={() => setSelectedOrderNumbers(allSelected ? [] : orders.map((o) => o.order_number))}
            aria-label="تحديد كل الطلبات المعروضة"
          />
        </label>
      ),
      render: (row) => (
        <label className={styles.checkLabel} onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={selectedOrderNumbers.includes(row.order_number)}
            onChange={() => setSelectedOrderNumbers((prev) => (prev.includes(row.order_number) ? prev.filter((id) => id !== row.order_number) : [...prev, row.order_number]))}
            aria-label={`تحديد الطلب ${row.order_number}`}
          />
        </label>
      ),
    },
    {
      key: 'order_number',
      label: adminAr.orders.orderNumber,
      isPrimary: true,
      render: (row) => (
        <div className={styles.orderNumberCol}>
          <OrderNumber value={row.order_number} withHash className={styles.orderNumberText} />
          <OrderDate date={row.created_at} showRelative label="" className={styles.orderDateSub} />
        </div>
      ),
    },
    {
      key: 'customer',
      label: adminAr.orders.customer,
      render: (row) => (
        <div className={styles.customerCol}>
          <span className={styles.customerName}>{row.customer_name || row.customer_phone || row.delivery_phone || row.order_number}</span>
          <span className={styles.customerPhone}>{row.customer_phone}</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: adminAr.orders.status,
      isStatus: true,
      render: (row) => <StatusChip status={row.status} label={row.status_label || undefined} size="sm" />,
    },
    {
      key: 'total_sdg',
      label: adminAr.orders.totalSdg,
      align: 'end',
      render: (row) => (
        <span className={styles.totalAmount}>
          {formatSdg(row.total_sdg)}
        </span>
      ),
    },
    {
      key: 'delivery_type',
      label: 'الاستلام',
      render: (row) => (
        <div className={styles.deliveryTypeCol}>
          {row.delivery_type === 'delivery' ? (
            <span className={styles.deliveryBadge}>
              <Truck size={13} />
              <span>توصيل</span>
            </span>
          ) : (
            <span className={styles.pickupBadge}>
              <Store size={13} />
              <span>استلام</span>
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      isActions: true,
      align: 'end',
      hideOnMobile: true,
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/orders/${row.order_number}`);
          }}
        >
          <span>التفاصيل</span>
          <ExternalLink size={13} />
        </Button>
      ),
    },
  ];

  return (
    <Page className={styles.container}>
      {/* Page Header */}
      <header className={styles.header}>
        <div className={styles.titleInfo}>
          <h1 className={styles.title}>{adminAr.orders.title}</h1>
          <p className={styles.subtitle}>
            {paging.total !== null ? `عدد الطلبات المطابقة: ${paging.total}` : adminAr.orders.subtitle}
          </p>
        </div>

        <div className={styles.headerActions}>
          <ExportFlow
            columns={ORDER_CSV_COLUMNS}
            filename="wex-orders"
            pii
            loadedRows={orders}
            total={paging.total}
            pageSize={ORDERS_EXPORT_LIMIT}
            keyOf={(o) => o.order_number}
            fetchPage={fetchExportPage}
            onExported={auditExport}
          />
          <Button variant="outline" size="sm" onClick={() => { fetchOrders(); loadCounts(); }}>
            <RefreshCw size={14} />
            <span>{adminAr.common.refresh}</span>
          </Button>
        </div>
      </header>

      {/* Brand Divider */}
      <div className={styles.titleDivider} aria-hidden="true" />

      {/* Horizontally Scrollable Status Filter Chips Bar */}
      <div className={styles.statusChipsScroll} role="tablist" aria-label="تصفية بحالة الطلب">
        {STATUS_FILTERS.map((item) => {
          const isActive = status === item.key;
          const count = item.key ? statusCounts[item.key] : undefined;
          return (
            <button
              key={item.key}
              type="button"
              className={`${styles.statusFilterChip} ${isActive ? styles.activeFilterChip : ''}`}
              onClick={() => handleStatusFilterChange(item.key)}
              role="tab"
              aria-selected={isActive}
            >
              <span>{item.label}</span>
              {count !== undefined && count > 0 && (
                <span className={styles.filterChipCount}>{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <FilterBar
        search={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder={adminAr.orders.searchPlaceholder}
        filterCount={activeFiltersCount}
        onClearFilters={handleClearFilters}
      >
        <div className={styles.filterSelects}>
          <Select
            label="الفترة"
            value={datePreset}
            onChange={(e) => {
              setDatePreset(e.target.value);
              setDateFrom('');
              setDateTo('');
            }}
            options={[
              { value: '', label: 'كل الفترات' },
              { value: 'today', label: 'اليوم' },
              { value: '7d', label: 'آخر 7 أيام' },
              { value: '30d', label: 'آخر 30 يوماً' },
            ]}
          />
          <Select
            label="طريقة الاستلام"
            value={deliveryType}
            onChange={(e) => setDeliveryType(e.target.value)}
            options={[
              { value: '', label: adminAr.orders.deliveryTypeAll },
              { value: 'pickup', label: adminAr.orders.pickup },
              { value: 'delivery', label: adminAr.orders.delivery },
            ]}
          />
          <Select
            label="القسيمة"
            value={hasCoupon}
            onChange={(e) => setHasCoupon(e.target.value)}
            options={[
              { value: '', label: 'الكل' },
              { value: '1', label: 'بقسيمة خصم' },
              { value: '0', label: 'بدون قسيمة' },
            ]}
          />
          <Input
            id="orders-date-from"
            label="من تاريخ"
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setDatePreset(''); }}
            error={dateError && dateFrom ? dateError : undefined}
          />
          <Input
            id="orders-date-to"
            label="إلى تاريخ"
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setDatePreset(''); }}
            error={dateError && dateTo ? dateError : undefined}
          />
        </div>
      </FilterBar>

      {/* Bulk Actions Toolbar (Visible when 1 or more orders selected) */}
      {selectedOrderNumbers.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="الإجراءات الجماعية للطلبات">
          <div className={styles.bulkInfo}>
            <span>تم تحديد {selectedOrderNumbers.length} طلب</span>
          </div>
          <div className={styles.bulkActions}>
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkExport}
            >
              <Download size={14} />
              <span>تصدير المحدد (CSV)</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedOrderNumbers([])}
            >
              إلغاء التحديد
            </Button>
          </div>
        </div>
      )}

      {error ? (
        <div role="alert" className={styles.pageNote}>
          <span>{error.message}</span>
          {error.requestId ? <span> رقم المرجع: <bdi dir="ltr">{error.requestId}</bdi></span> : null}
          <Button variant="outline" size="sm" onClick={() => fetchOrders()}>إعادة المحاولة</Button>
        </div>
      ) : null}

      {/* DataList Table / Cards View */}
      <DataList
        columns={columns}
        data={orders}
        keyField="order_number"
        loading={loading}
        emptyMessage={adminAr.common.noResults}
        onRowClick={(row) => navigate(`/admin/orders/${row.order_number}`)}
      />

      {paging.hasMore ? (
        <div className={styles.loadMore}>
          <p className={styles.loadMoreInfo} role="status">
            المعروض {orders.length}{paging.total !== null ? ` من ${paging.total}` : ''}
          </p>
          <Button variant="outline" onClick={() => fetchOrders({ cursor: paging.nextCursor })} disabled={loadingMore}>
            {loadingMore ? 'جارٍ التحميل...' : 'عرض المزيد'}
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
