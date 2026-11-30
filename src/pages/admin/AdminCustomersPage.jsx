import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { formatDate } from '../../utils/formatters';
import { buildCustomersQuery, customerOrdersLink, mapCustomer } from '../../features/customers/customersLogic';
import useCursorList from '../../features/customers/useCursorList';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import DataList from '../../components/admin/DataList';
import FilterBar from '../../components/admin/FilterBar';
import Page from '../../components/common/Page';
import common from './AdminCommon.module.css';
import styles from './AdminListPages.module.css';

/** Read-only customers with order counts. Role and status changes stay in 'المستخدمون' (admin). */
export default function AdminCustomersPage() {
  const [search, setSearch] = useState('');
  const [isActive, setIsActive] = useState('');
  const list = useCursorList(
    (cursor) => adminApi.getCustomers(buildCustomersQuery({ search, isActive, cursor })),
    mapCustomer,
    [search, isActive]
  );

  const columns = [
    {
      key: 'name',
      label: 'العميل',
      isPrimary: true,
      render: (c) => (
        <div className={styles.cell}>
          <span className={styles.strong}>{c.name || 'بدون اسم'}</span>
          {c.email ? <bdi dir="ltr" className={styles.muted}>{c.email}</bdi> : null}
        </div>
      ),
    },
    { key: 'phone', label: 'الهاتف', render: (c) => (c.phone ? <bdi dir="ltr">{c.phone}</bdi> : '—') },
    { key: 'orders', label: 'الطلبات', align: 'end', render: (c) => <span className={styles.strong}>{c.ordersCount}</span> },
    { key: 'last', label: 'آخر طلب', render: (c) => (c.lastOrderAt ? formatDate(c.lastOrderAt) : 'لا طلبات بعد') },
    {
      key: 'status',
      label: 'الحالة',
      isStatus: true,
      render: (c) => <span className={c.isActive ? styles.on : styles.off}>{c.isActive ? 'نشط' : 'موقوف'}</span>,
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      isActions: true,
      align: 'end',
      render: (c) => (
        <Link to={customerOrdersLink(c)} className={styles.linkBtn} aria-label={`عرض طلبات ${c.name || c.phone}`}>
          <Package size={14} aria-hidden="true" />
          <span>عرض الطلبات</span>
        </Link>
      ),
    },
  ];

  return (
    <Page className={common.container}>
      <header className={common.header}>
        <div className={common.titleInfo}>
          <h1 className={common.title}>العملاء</h1>
          <p className={common.subtitle}>
            {list.paging.total !== null ? `عدد العملاء المطابقين: ${list.paging.total}` : 'قائمة للقراءة فقط مع عدد الطلبات'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={list.reload}>
          <RefreshCw size={14} />
          <span>تحديث</span>
        </Button>
      </header>
      <div className={common.titleDivider} aria-hidden="true" />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث بالاسم أو الهاتف أو البريد"
        filterCount={isActive ? 1 : 0}
        onClearFilters={() => { setSearch(''); setIsActive(''); }}
      >
        <Select
          label="حالة الحساب"
          value={isActive}
          onChange={(e) => setIsActive(e.target.value)}
          options={[{ value: '', label: 'الكل' }, { value: '1', label: 'نشط' }, { value: '0', label: 'موقوف' }]}
        />
      </FilterBar>

      {list.error ? (
        <div role="alert" className={styles.note}>
          <span>{list.error.message}</span>
          {list.error.requestId ? <span> رقم المرجع: <bdi dir="ltr">{list.error.requestId}</bdi></span> : null}
          <Button variant="outline" size="sm" onClick={list.reload}>إعادة المحاولة</Button>
        </div>
      ) : null}

      <DataList columns={columns} data={list.rows} keyField="id" loading={list.loading} emptyMessage="لا يوجد عملاء مطابقون." />

      {list.paging.hasMore ? (
        <div className={styles.loadMore}>
          <p role="status" className={styles.muted}>المعروض {list.rows.length}{list.paging.total !== null ? ` من ${list.paging.total}` : ''}</p>
          <Button variant="outline" onClick={list.more} disabled={list.loadingMore}>{list.loadingMore ? 'جارٍ التحميل...' : 'عرض المزيد'}</Button>
        </div>
      ) : null}
    </Page>
  );
}
