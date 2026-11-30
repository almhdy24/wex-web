import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw, Truck, Store, ExternalLink, CheckSquare, Square, Download } from 'lucide-react';
import { describeApiError } from '../../api/errorMapper';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import ExportFlow from '../../features/export/ExportFlow';
import { buildCsv, downloadCsv } from '../../utils/csv';
import { ORDER_CSV_COLUMNS } from '../../features/orders/orderCsv';
import { splitSearch, matchesName, dateRangeFor, inRange } from '../../features/orders/orderLogic';
import { applyQueueFilters } from '../../features/dashboard/dashboardLogic';
import { adminApi } from '../../api/admin';
import { adminAr } from '../../content/admin.ar';
import { formatSdg } from '../../utils/formatters';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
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
  const [searchParams, setSearchParams] = useSearchParams();

  const [rawOrders, setRawOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedOrderNumbers, setSelectedOrderNumbers] = useState([]);

  // Filter States synced with URL
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [deliveryType, setDeliveryType] = useState(searchParams.get('delivery_type') || '');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  // Dashboard deep-link filters. date: today|7d|30d, lock=soon, sla=over (client-side on the loaded page,
  // because the API only filters by status, delivery_type and q).
  const [datePreset, setDatePreset] = useState(searchParams.get('date') || '');
  const lock = searchParams.get('lock') || '';
  const sla = searchParams.get('sla') || '';
  const [slaHours, setSlaHours] = useState(null);
  const queueMode = Boolean(lock || sla || datePreset);
  const PAGE_SIZE = queueMode ? 50 : 15;

  // Status Counts from Dashboard for the filter chips
  const [statusCounts, setStatusCounts] = useState({});

  const loadCounts = useCallback(() => {
    adminApi.getDashboard().then((res) => {
      if (res.data?.orders_by_status) {
        setStatusCounts(res.data.orders_by_status);
      }
    }).catch(() => {});
  }, []);
  useEffect(() => {
    loadCounts();
    if (sla) adminApi.getSettings().then((r) => setSlaHours(Number(r?.data?.review_sla_hours) || null)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, per_page: PAGE_SIZE };
      if (status) params.status = status;
      if (deliveryType) params.delivery_type = deliveryType;
      if (splitSearch(search).server) params.q = splitSearch(search).server;

      const res = await adminApi.getOrders(params);
      setRawOrders(res.data || []);
      setMeta(res.meta || null);

      // Update URL query parameters
      const nextParams = {};
      if (status) nextParams.status = status;
      if (deliveryType) nextParams.delivery_type = deliveryType;
      if (search.trim()) nextParams.q = search.trim();
      if (datePreset) nextParams.date = datePreset;
      if (lock) nextParams.lock = lock;
      if (sla) nextParams.sla = sla;
      if (page > 1) nextParams.page = String(page);
      setSearchParams(nextParams, { replace: true });
    } catch (err) {
      setError(describeApiError(err, 'تعذر تحميل الطلبات. حاول مجدداً.').message);
    } finally {
      setLoading(false);
    }
  }, [page, status, deliveryType, search, datePreset, lock, sla, PAGE_SIZE, setSearchParams]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // No polling: refresh on focus, at most once a minute.
  useFocusRefresh(() => { fetchOrders(); loadCounts(); });

  // What the table shows: the fetched page narrowed by the client-side filters.
  const orders = useMemo(() => {
    const range = dateRangeFor(datePreset === 'today' || datePreset === '7d' || datePreset === '30d' ? datePreset : '');
    let rows = rawOrders.filter((o) => inRange(o, range));
    const { name } = splitSearch(search);
    if (name) rows = rows.filter((o) => matchesName(o, name));
    return applyQueueFilters(rows, { lock, sla }, { slaHours });
  }, [rawOrders, datePreset, search, lock, sla, slaHours]);

  const handleStatusFilterChange = (newStatus) => {
    setStatus(newStatus);
    setPage(1);
  };

  const handleClearFilters = () => {
    setStatus('');
    setDeliveryType('');
    setSearch('');
    setDatePreset('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const activeFiltersCount = (status ? 1 : 0) + (deliveryType ? 1 : 0) + (search ? 1 : 0) + (datePreset ? 1 : 0) + (lock ? 1 : 0) + (sla ? 1 : 0);

  const allSelected = orders.length > 0 && selectedOrderNumbers.length === orders.length;

  const handleBulkExport = () => {
    if (selectedOrderNumbers.length === 0) return;
    const selectedOrders = orders.filter((o) => selectedOrderNumbers.includes(o.order_number));
    downloadCsv(`wex-orders-selected-${new Date().toISOString().slice(0, 10)}.csv`, buildCsv(ORDER_CSV_COLUMNS, selectedOrders));
  };

  const fetchExportPage = async (p) => {
    const params = { page: p, per_page: 50 };
    if (status) params.status = status;
    if (deliveryType) params.delivery_type = deliveryType;
    if (splitSearch(search).server) params.q = splitSearch(search).server;
    const res = await adminApi.getOrders(params);
    return { rows: res.data || [], hasMore: (res.meta?.page || p) < (res.meta?.total_pages || 0) };
  };

  // Columns definition for DataList
  const columns = [
    {
      key: 'select',
      isSelect: true,
      label: (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            if (allSelected) {
              setSelectedOrderNumbers([]);
            } else {
              setSelectedOrderNumbers(orders.map((o) => o.order_number));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              if (allSelected) {
                setSelectedOrderNumbers([]);
              } else {
                setSelectedOrderNumbers(orders.map((o) => o.order_number));
              }
            }
          }}
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
          aria-label={allSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
        >
          {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
        </span>
      ),
      render: (row) => {
        const isSelected = selectedOrderNumbers.includes(row.order_number);
        return (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedOrderNumbers((prev) =>
                isSelected ? prev.filter((id) => id !== row.order_number) : [...prev, row.order_number]
              );
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                setSelectedOrderNumbers((prev) =>
                  isSelected ? prev.filter((id) => id !== row.order_number) : [...prev, row.order_number]
                );
              }
            }}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            aria-label={isSelected ? `إلغاء تحديد الطلب ${row.order_number}` : `تحديد الطلب ${row.order_number}`}
          >
            {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
          </span>
        );
      },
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
      render: (row) => <StatusChip status={row.status} size="sm" />,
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
            {meta?.total !== undefined ? `إجمالي الطلبات المسجلة: ${meta.total}` : adminAr.orders.subtitle}
          </p>
        </div>

        <div className={styles.headerActions}>
          <ExportFlow
            columns={ORDER_CSV_COLUMNS}
            filename="wex-orders"
            pii
            loadedRows={orders}
            total={queueMode || splitSearch(search).name ? null : meta?.total ?? null}
            pageSize={queueMode ? 50 : PAGE_SIZE}
            keyOf={(o) => o.order_number}
            fetchPage={queueMode || splitSearch(search).name ? undefined : fetchExportPage}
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
          const count = item.key ? statusCounts[item.key] : meta?.total;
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
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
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
              setPage(1);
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
            onChange={(e) => {
              setDeliveryType(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: adminAr.orders.deliveryTypeAll },
              { value: 'pickup', label: adminAr.orders.pickup },
              { value: 'delivery', label: adminAr.orders.delivery },
            ]}
          />
        </div>
      </FilterBar>

      {queueMode || splitSearch(search).name ? (
        <p className={styles.pageNote} role="note">
          {splitSearch(search).name ? 'البحث بالاسم يعمل على الصفحة المعروضة فقط. للبحث الشامل استخدم رقم الطلب أو الهاتف. ' : ''}
          {queueMode ? 'الفترة والتصفية الجاهزة تُطبَّق على الصفحة المعروضة (50 طلباً). انتقل للصفحة التالية لعرض المزيد.' : ''}
        </p>
      ) : null}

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

      {/* DataList Table / Cards View */}
      <DataList
        columns={columns}
        data={orders}
        keyField="order_number"
        loading={loading}
        emptyMessage={error || adminAr.common.noResults}
        onRowClick={(row) => navigate(`/admin/orders/${row.order_number}`)}
        pagination={
          meta
            ? {
                page: meta.page,
                totalPages: meta.total_pages,
                totalItems: meta.total,
                onPageChange: (newPage) => setPage(newPage),
              }
            : null
        }
      />
    </Page>
  );
}
