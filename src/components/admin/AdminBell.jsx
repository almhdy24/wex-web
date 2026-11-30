import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Package, CreditCard } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { relativeTimeAr } from '../../utils/relativeTimeAr';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../features/staff/permissions';
import useFocusRefresh from '../../hooks/useFocusRefresh';
import styles from './AdminBell.module.css';

/**
 * Staff bell. Loads /admin/activity on mount and when the tab regains focus (at most once a minute, no timer;
 * hosting budget), using the `since` cursor from the last response,
 * keeps the unread count until the panel is opened, and calls onNew(items) when new items arrive
 * after the first load (the first load is silent).
 */
export default function AdminBell({ onNew }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const cursor = useRef(0);
  const first = useRef(true);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const { user } = useAuth();
  const canBroadcast = can(user?.role, 'push.manage');

  const poll = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const res = await adminApi.getActivity(cursor.current);
      const fresh = res.data || [];
      cursor.current = res.meta?.cursor ?? cursor.current;
      if (first.current) {
        first.current = false;
        setItems(fresh);
        return;
      }
      if (fresh.length > 0) {
        setItems((prev) => [...fresh, ...prev].slice(0, 30));
        setUnread((u) => u + fresh.length);
        onNewRef.current?.(fresh);
      }
    } catch {
      // Retried on the next focus.
    }
  }, []);

  const { markLoaded } = useFocusRefresh(poll);
  useEffect(() => {
    poll();
    markLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poll]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const toggle = () => {
    setOpen((o) => !o);
    setUnread(0);
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        ref={btnRef}
        className={styles.btn}
        onClick={toggle}
        aria-label={unread > 0 ? `آخر النشاط، ${unread} جديد` : 'آخر النشاط'}
        aria-expanded={open}
      >
        <Bell size={18} />
        {unread > 0 && <span className={styles.dot} aria-hidden="true" />}
      </button>
      {open && (
        <div className={styles.panel} role="dialog" aria-label="آخر النشاط">
          <div className={styles.head}>آخر النشاط</div>
          {items.length === 0 ? (
            <p className={styles.empty}>لا يوجد نشاط جديد.</p>
          ) : (
            <ul className={styles.list}>
              {items.filter((it) => it.order_number).map((it) => (
                <li key={it.id}>
                  <Link
                    to={`/admin/orders/${encodeURIComponent(it.order_number)}`}
                    className={styles.item}
                    onClick={() => setOpen(false)}
                  >
                    <span className={styles.icon}>
                      {it.kind === 'payment' ? <CreditCard size={16} /> : <Package size={16} />}
                    </span>
                    <span className={styles.text}>
                      <strong>{it.title}</strong>
                      <span>{it.body}</span>
                      <time dateTime={it.created_at}>{relativeTimeAr(it.created_at)}</time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {canBroadcast ? (
            <Link to="/admin/settings" className={styles.foot} onClick={() => setOpen(false)}>
              إرسال إشعار للعملاء
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}
