import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Info } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Skeleton from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import PagesList from './pagesEditor/PagesList';
import PageEditor from './pagesEditor/PageEditor';
import { LEGAL_BANNER } from './pagesEditor/pagesLogic';
import styles from './AdminPagesPage.module.css';

/**
 * Store pages editor: the eight public pages (privacy, terms, returns, delivery, contact, faq, delete-account, about)
 * and any other page live in the database and are edited here; the website and the app have no built-in text.
 */
export default function AdminPagesPage() {
  const { user } = useAuth() || {};
  const isAdmin = user?.role === 'admin';
  const { error: toastError } = useToast();
  const [pages, setPages] = useState([]);
  const [values, setValues] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  /** @type {[null | {kind: 'edit', page: object} | {kind: 'new', slug: string}, Function]} */
  const [editing, setEditing] = useState(null);

  const fetchPages = useCallback(async () => {
    setError(null);
    try {
      const res = await api.get('/admin/pages?per_page=100');
      setPages(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.message || 'تعذر تحميل الصفحات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPages();
    api.get('/policies/values').then((res) => setValues(res?.data || null)).catch(() => setValues(null));
  }, [fetchPages]);

  const openEdit = async (p) => {
    try {
      const res = await api.get(`/admin/pages/${p.id}`);
      setEditing({ kind: 'edit', page: res?.data || p });
    } catch {
      setEditing({ kind: 'edit', page: p });
      toastError('تعذر تحميل أحدث نسخة من الصفحة. تظهر هنا النسخة المحفوظة في القائمة.');
    }
  };

  const onSaved = (saved) => {
    setEditing({ kind: 'edit', page: saved });
    fetchPages();
  };

  const closeEditor = () => { setEditing(null); fetchPages(); };

  if (editing) {
    const e = editing;
    return (
      <Page className={styles.container}>
        <PageEditor
          key={e.kind === 'edit' ? `${e.page.id}:${e.page.updated_at}` : `new:${e.slug}`}
          page={e.kind === 'edit' ? e.page : null}
          initialSlug={e.kind === 'new' ? e.slug : ''}
          values={values}
          isAdmin={isAdmin}
          onSaved={onSaved}
          onClose={closeEditor}
          onDeleted={closeEditor}
        />
      </Page>
    );
  }

  return (
    <Page className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>إدارة الصفحات التعريفية والسياسات</h1>
          <p className={styles.subtitle}>النصوص التي يراها الزوار في الموقع والتطبيق. لا يوجد نص مدمج في الكود.</p>
        </div>
        {isAdmin && (
          <Button variant="primary" onClick={() => setEditing({ kind: 'new', slug: '' })}>
            <Plus size={16} aria-hidden="true" />
            <span>إضافة صفحة جديدة</span>
          </Button>
        )}
      </div>

      <div className={styles.titleDivider} aria-hidden="true" />

      <div className={styles.noticeBanner} role="note">
        <Info size={18} className={styles.noticeIcon} aria-hidden="true" />
        <span className={styles.noticeText}>{LEGAL_BANNER}</span>
      </div>

      {loading ? (
        <div className={styles.loadingGrid} aria-busy="true">
          <Skeleton height="100px" borderRadius="var(--radius-lg)" />
          <Skeleton height="100px" borderRadius="var(--radius-lg)" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); fetchPages(); }} />
      ) : (
        <PagesList
          pages={pages}
          onEdit={openEdit}
          canEdit={isAdmin}
          onCreate={(slug) => setEditing({ kind: 'new', slug })}
        />
      )}
    </Page>
  );
}
