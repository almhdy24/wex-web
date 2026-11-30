import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { formatDate } from '../../utils/formatters';
import Modal from '../../components/common/Modal';
import StatusChip from '../../components/admin/StatusChip';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Input from '../../components/common/Input';
import DataList from '../../components/admin/DataList';
import FilterBar from '../../components/admin/FilterBar';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import { describeApiError } from '../../api/errorMapper';
import { ENTITY_OPTIONS, ACTION_OPTIONS, formatAuditSentence, actorName, actionLabel, auditTone, entityLabel, buildAuditQuery, validateAuditDates, detailsForDisplay } from '../../features/audit/auditLogic';
import styles from './AdminAuditLogsPage.module.css';

export default function AdminAuditLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [logs, setLogs] = useState([]);
  const [paging, setPaging] = useState({ nextCursor: null, hasMore: false });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  // Filters from URL
  const actionFilter = searchParams.get('action') || '';
  const entityFilter = searchParams.get('entity') || '';
  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';
  const dateError = validateAuditDates(dateFrom, dateTo);

  // Details Modal
  const [detailsModal, setDetailsModal] = useState({ open: false, log: null });

  const seqRef = useRef(0);
  const fetchLogs = useCallback(async (cursor = '') => {
    if (dateError) return;
    const seq = ++seqRef.current; // the newest request wins
    if (cursor) setLoadingMore(true); else setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getAuditLogs(buildAuditQuery({ action: actionFilter, entity: entityFilter, dateFrom, dateTo, cursor }));
      if (seq !== seqRef.current) return;
      const rows = Array.isArray(res.data) ? res.data : [];
      setLogs((prev) => (cursor ? prev.concat(rows) : rows));
      const next = res.meta?.next_cursor || null;
      setPaging({ nextCursor: next, hasMore: Boolean(res.meta?.has_more) && Boolean(next) });
    } catch (err) {
      if (seq !== seqRef.current) return;
      setError(describeApiError(err, 'تعذر تحميل سجل العمليات. حاول مجدداً.'));
    } finally {
      if (seq === seqRef.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [actionFilter, entityFilter, dateFrom, dateTo, dateError]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const updateParam = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val !== undefined && val !== null && val !== '') {
      next.set(key, val);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const activeFiltersCount = useMemo(
    () => [entityFilter, actionFilter, dateFrom, dateTo].filter(Boolean).length,
    [entityFilter, actionFilter, dateFrom, dateTo]
  );

  const columns = [
    {
      key: 'sentence',
      label: 'العملية',
      isPrimary: true,
      render: (log) => (
        <div className={styles.sentenceCell}>
          <span className={styles.sentenceText}>{formatAuditSentence(log)}</span>
          <div className={styles.sentenceMeta}>
            <span>{actorName(log)}</span>
            <span>·</span>
            <span>{formatDate(log.created_at)}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'الإجراء',
      render: (log) => <StatusChip variant={auditTone(log.action)} label={actionLabel(log.action)} />,
    },
    {
      key: 'entity',
      label: 'الكيان',
      render: (log) => (
        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-navy)' }}>
          {entityLabel(log.entity || log.entity_type)}
        </span>
      ),
    },
    {
      key: 'ip',
      label: 'عنوان IP',
      hideOnMobile: true,
      render: (log) => (
        <span className={styles.ipText} dir="ltr">
          {log.ip || log.ip_address || '—'}
        </span>
      ),
    },
    {
      key: 'details',
      label: 'التفاصيل',
      isStatus: true,
      render: (log) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setDetailsModal({ open: true, log })}
          aria-label="عرض تفاصيل العملية"
        >
          <Eye size={14} />
          <span>عرض</span>
        </Button>
      ),
    },
  ];

  return (
    <Page className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.titleInfo}>
          <h1 className={styles.title}>سجل العمليات الإدارية</h1>
          <p className={styles.subtitle}>
            تتبع زمني لكافة القرارات وتعديلات الأسعار والطلبات التي تمت في لوحة التحكم
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => fetchLogs()}>
          <RefreshCw size={14} />
          <span>تحديث السجل</span>
        </Button>
      </header>

      {/* Decorative Ribbon */}
      <div className={styles.titleDivider} aria-hidden="true" />

      {/* Filter Bar */}
      <FilterBar
        filterCount={activeFiltersCount}
        onClearFilters={() => setSearchParams(new URLSearchParams())}
      >
        <Select
          label="الكيان"
          value={entityFilter}
          onChange={(e) => updateParam('entity', e.target.value)}
          options={[{ value: '', label: 'كافة الكيانات' }, ...ENTITY_OPTIONS]}
        />
        <Select
          label="نوع الإجراء"
          value={actionFilter}
          onChange={(e) => updateParam('action', e.target.value)}
          options={[{ value: '', label: 'كافة الإجراءات' }, ...ACTION_OPTIONS]}
        />
        <Input
          id="audit-date-from"
          label="من تاريخ"
          type="date"
          value={dateFrom}
          onChange={(e) => updateParam('date_from', e.target.value)}
          error={dateError && dateFrom ? dateError : undefined}
        />
        <Input
          id="audit-date-to"
          label="إلى تاريخ"
          type="date"
          value={dateTo}
          onChange={(e) => updateParam('date_to', e.target.value)}
          error={dateError && dateTo ? dateError : undefined}
        />
      </FilterBar>

      {/* Main Content */}
      {error && !loading ? (
        <ErrorState message={error.message} onRetry={() => fetchLogs()} />
      ) : (
        <DataList
          columns={columns}
          data={logs}
          loading={loading}
          emptyMessage="لا توجد عمليات مسجلة تطابق التصفية الحالية"
        />
      )}

      {paging.hasMore && !error ? (
        <div className={styles.loadMore}>
          <p className={styles.loadMoreInfo} role="status">المعروض {logs.length} عملية</p>
          <Button variant="outline" onClick={() => fetchLogs(paging.nextCursor)} disabled={loadingMore}>
            {loadingMore ? 'جارٍ التحميل...' : 'عرض المزيد'}
          </Button>
        </div>
      ) : null}

      {/* Details Modal */}
      <Modal
        isOpen={detailsModal.open}
        onClose={() => setDetailsModal({ open: false, log: null })}
        title="تفاصيل العملية الإدارية"
        footer={
          <Button variant="ghost" onClick={() => setDetailsModal({ open: false, log: null })}>
            إغلاق
          </Button>
        }
      >
        {detailsModal.log && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div>
              <strong style={{ fontSize: 'var(--text-sm)', color: 'var(--color-navy)' }}>
                الوصف المقروء:
              </strong>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-700)', margin: '4px 0 0' }}>
                {formatAuditSentence(detailsModal.log)}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-2)' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>المستخدم:</span>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  {actorName(detailsModal.log)}
                </div>
              </div>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>التاريخ والوقت:</span>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  {formatDate(detailsModal.log.created_at)}
                </div>
              </div>
            </div>

            <div>
              <span style={{ fontSize: '11px', color: 'var(--color-slate-500)' }}>البيانات الفنية (JSON):</span>
              <pre className={styles.detailsJson} dir="ltr">
                {JSON.stringify(detailsForDisplay(detailsModal.log), null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </Page>
  );
}
