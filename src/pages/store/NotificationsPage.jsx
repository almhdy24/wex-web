import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck, Package, Clock, CreditCard, Tag, Trash2, ShieldAlert, BellRing } from 'lucide-react';
import { notificationsApi } from '../../api/notifications';
import { relativeTimeAr } from '../../utils/relativeTimeAr';
import { validateSameOriginUrl } from '../../utils/swPushHelpers';
import { usePush } from '../../context/PushContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { Skeleton } from '../../components/common/Skeleton';
import Page from '../../components/common/Page';
import AppBar from '../../components/common/AppBar';
import { t } from '../../content/ar';
import styles from './NotificationsPage.module.css';

const FILTERS = [
  { id: '', label: 'الكل' },
  { id: 'orders', label: 'الطلبات' },
  { id: 'promos', label: 'العروض' },
];

// Africa/Khartoum is a fixed UTC+2: bucket by that day, not the device's.
function dayBucket(iso, now = new Date()) {
  const day = (d) => {
    const k = new Date(new Date(d).getTime() + 2 * 3600 * 1000);
    return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate());
  };
  if (!iso) return 'أقدم';
  const diff = Math.round((day(now) - day(iso)) / 86400000);
  if (diff <= 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  return 'أقدم';
}

function TypeIcon({ type }) {
  if (type?.startsWith('payment')) return <CreditCard size={18} aria-hidden="true" />;
  if (type === 'price_lock_expiring') return <Clock size={18} aria-hidden="true" />;
  if (type?.startsWith('account_deletion')) return <ShieldAlert size={18} aria-hidden="true" />;
  if (type === 'back_in_stock') return <BellRing size={18} aria-hidden="true" />;
  if (type === 'announcement' || type === 'price_alert') return <Tag size={18} aria-hidden="true" />;
  return <Package size={18} aria-hidden="true" />;
}

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('');
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [undo, setUndo] = useState(null); // { item, index }
  const undoTimer = useRef(null);
  const { success, error: toastError } = useToast();
  const push = usePush();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationsApi.getNotifications({ per_page: 20, type: filter });
      setItems(res.data || []);
      setNextCursor(res.meta?.next_cursor ?? null);
    } catch (err) {
      setError(err.message || 'تعذر تحميل الإشعارات');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await notificationsApi.getNotifications({ per_page: 20, type: filter, cursor: nextCursor });
      setItems((prev) => [...prev, ...(res.data || [])]);
      setNextCursor(res.meta?.next_cursor ?? null);
    } catch (err) {
      toastError(err.message || 'تعذر تحميل المزيد');
    } finally {
      setLoadingMore(false);
    }
  };

  const open = async (notif) => {
    if (!notif.is_read) {
      setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
      try {
        await notificationsApi.markRead(notif.id);
        push?.refreshUnreadCount();
      } catch {
        setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: false } : n)));
      }
    }
    const order = notif.order_number || notif.data?.order_number;
    const link = notif.deep_link || notif.data?.url;
    if (notif.type?.startsWith('account_deletion')) {
      navigate('/account?tab=security');
    } else if (order) {
      navigate(`/orders/${order}`);
    } else if (link) {
      const target = validateSameOriginUrl(link, window.location.origin);
      if (target !== '/notifications') navigate(target);
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      push?.refreshUnreadCount();
      success('تم تعليم كل الإشعارات كمقروءة');
    } catch (err) {
      toastError(err.message || 'تعذر تحديث الإشعارات');
    } finally {
      setMarkingAll(false);
    }
  };

  // Delete with undo: hide at once, call the API after 5 s unless undone.
  const remove = (item) => {
    const index = items.findIndex((n) => n.id === item.id);
    if (undo) {
      clearTimeout(undoTimer.current);
      notificationsApi.remove(undo.item.id).catch(() => {});
    }
    setItems((prev) => prev.filter((n) => n.id !== item.id));
    setUndo({ item, index });
    undoTimer.current = setTimeout(async () => {
      setUndo(null);
      try {
        await notificationsApi.remove(item.id);
        push?.refreshUnreadCount();
      } catch {
        setItems((prev) => [item, ...prev]);
        toastError('تعذر حذف الإشعار');
      }
    }, 5000);
  };

  const undoRemove = () => {
    if (!undo) return;
    clearTimeout(undoTimer.current);
    setItems((prev) => {
      const next = [...prev];
      next.splice(Math.min(undo.index, next.length), 0, undo.item);
      return next;
    });
    setUndo(null);
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  const rows = [];
  let lastBucket = null;
  items.forEach((n) => {
    const b = dayBucket(n.created_at);
    if (b !== lastBucket) {
      rows.push({ header: b });
      lastBucket = b;
    }
    rows.push({ n });
  });

  return (
    <div className={styles.pageWrapper}>
      <AppBar
        tone="navy"
        style={{ '--header-bottom': '36px' }}
        title={t('notifications.title')}
        showBack={true}
        showCart={false}
      />
      <Page className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>{t('notifications.title')}</h1>
            <div className={styles.counterBadge}>
              <span className={styles.unreadTag}>غير مقروء ({unreadCount})</span>
            </div>
          </div>
          {unreadCount > 0 && (
            <button type="button" disabled={markingAll} onClick={markAll} className={styles.markAllBtn}>
              <CheckCheck size={14} />
              <span>{t('notifications.markAllRead')}</span>
            </button>
          )}
        </header>

        <div className={styles.filters} role="tablist" aria-label="تصفية الإشعارات">
          {FILTERS.map((f) => (
            <button
              key={f.id || 'all'}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`${styles.chip} ${filter === f.id ? styles.chipActive : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading ? (
          <div className={styles.list}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={styles.skeletonCard}>
                <Skeleton width="45%" height="18px" />
                <Skeleton width="85%" height="14px" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title={t('notifications.noNotificationsTitle')}
            description={t('notifications.noNotificationsDesc')}
            actionLabel={t('common.backToHome')}
            onAction={() => navigate('/')}
          />
        ) : (
          <div className={styles.list}>
            {rows.map((row, i) =>
              row.header ? (
                <h2 key={`h${row.header}${i}`} className={styles.groupHeader}>{row.header}</h2>
              ) : (
                <article
                  key={row.n.id}
                  className={`${styles.card} ${!row.n.is_read ? styles.cardUnread : ''}`}
                >
                  <button type="button" className={styles.cardMain} onClick={() => open(row.n)}>
                    <span className={styles.typeIcon}><TypeIcon type={row.n.type} /></span>
                    <span className={styles.cardText}>
                      <span className={styles.cardHeading}>
                        {row.n.title}
                        {!row.n.is_read && <span className={styles.unreadDot} aria-label="غير مقروء" />}
                      </span>
                      {row.n.body && <span className={styles.cardBody}>{row.n.body}</span>}
                      <span className={styles.timeLabel}>{relativeTimeAr(row.n.created_at)}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    aria-label="حذف الإشعار"
                    onClick={() => remove(row.n)}
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              )
            )}
            {nextCursor && (
              <button type="button" className={styles.loadMore} disabled={loadingMore} onClick={loadMore}>
                {loadingMore ? 'جارٍ التحميل' : 'عرض المزيد'}
              </button>
            )}
          </div>
        )}

        {undo && (
          <div className={styles.undoBar} role="status">
            <span>تم حذف الإشعار</span>
            <button type="button" onClick={undoRemove}>تراجع</button>
          </div>
        )}
      </Page>
    </div>
  );
}
