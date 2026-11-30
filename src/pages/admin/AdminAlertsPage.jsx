import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../features/staff/permissions';
import { formatDate } from '../../utils/formatters';
import { ALERT_TYPES, buildAlertsQuery, mapAlert } from '../../features/customers/customersLogic';
import useCursorList from '../../features/customers/useCursorList';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import DataList from '../../components/admin/DataList';
import Page from '../../components/common/Page';
import common from './AdminCommon.module.css';
import styles from './AdminListPages.module.css';

/** Customer demand per product (back in stock, price drop). No personal data is returned or shown. */
export default function AdminAlertsPage() {
  const { user } = useAuth();
  const canEdit = can(user?.role, 'products.manage');
  const [type, setType] = useState('');
  const list = useCursorList((cursor) => adminApi.getAlerts(buildAlertsQuery({ type, cursor })), mapAlert, [type]);

  const columns = [
    { key: 'product', label: 'الجهاز', isPrimary: true, render: (a) => <span className={styles.strong}>{a.productName || `#${a.productId}`}</span> },
    { key: 'type', label: 'نوع الطلب', render: (a) => a.typeLabel },
    { key: 'waiting', label: 'بانتظار الإشعار', align: 'end', render: (a) => <span className={styles.strong}>{a.waitingCount}</span> },
    { key: 'oldest', label: 'أقدم طلب', render: (a) => (a.oldestAt ? formatDate(a.oldestAt) : '—') },
    { key: 'stock', label: 'المخزون', align: 'end', render: (a) => (a.stock === null ? '—' : a.stock) },
    {
      key: 'actions',
      label: 'الإجراءات',
      isActions: true,
      align: 'end',
      render: (a) => (canEdit ? (
        <Link to={`/admin/products/${a.productId}/edit`} className={styles.linkBtn} aria-label={`تعديل ${a.productName}`}>
          <Pencil size={14} aria-hidden="true" />
          <span>تعديل الجهاز</span>
        </Link>
      ) : null),
    },
  ];

  return (
    <Page className={common.container}>
      <header className={common.header}>
        <div className={common.titleInfo}>
          <h1 className={common.title}>طلبات الإشعار عند التوفر</h1>
          <p className={common.subtitle}>عدد العملاء المنتظرين لكل جهاز. لا تظهر بيانات العملاء.</p>
        </div>
        <Button variant="outline" size="sm" onClick={list.reload}>
          <RefreshCw size={14} />
          <span>تحديث</span>
        </Button>
      </header>
      <div className={common.titleDivider} aria-hidden="true" />

      <div className={styles.filterRow}>
        <Select
          label="نوع الطلب"
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[{ value: '', label: 'الكل' }, ...Object.entries(ALERT_TYPES).map(([value, label]) => ({ value, label }))]}
        />
      </div>

      {list.error ? (
        <div role="alert" className={styles.note}>
          <span>{list.error.message}</span>
          {list.error.requestId ? <span> رقم المرجع: <bdi dir="ltr">{list.error.requestId}</bdi></span> : null}
          <Button variant="outline" size="sm" onClick={list.reload}>إعادة المحاولة</Button>
        </div>
      ) : null}

      <DataList columns={columns} data={list.rows} keyField="key" loading={list.loading} emptyMessage="لا توجد طلبات إشعار قائمة الآن." />

      {list.paging.hasMore ? (
        <div className={styles.loadMore}>
          <p role="status" className={styles.muted}>المعروض {list.rows.length}</p>
          <Button variant="outline" onClick={list.more} disabled={list.loadingMore}>{list.loadingMore ? 'جارٍ التحميل...' : 'عرض المزيد'}</Button>
        </div>
      ) : null}
    </Page>
  );
}
