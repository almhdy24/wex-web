import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../api/client';
import { fieldErrors } from '../../../api/errorMapper';
import { useToast } from '../../../context/ToastContext';
import Drawer from '../../../components/common/Drawer';
import Button from '../../../components/common/Button';
import DateText from '../../../components/common/DateText';
import Skeleton from '../../../components/common/Skeleton';
import ErrorState from '../../../components/common/ErrorState';
import ConfirmDialog from '../../../components/admin/ConfirmDialog';
import { PageBlocks } from '../../../components/policy/PolicyArticle';
import { parseBody } from '../../../utils/storePage';
import styles from './PageEditor.module.css';

/**
 * The last 10 saved versions of a page (GET /admin/pages/{id}/revisions): date, length, a plain preview of the old
 * text (no diff) and a confirmed restore (POST /admin/pages/{id}/restore/{revisionId}).
 * @param {{page: {id: number, title: string}, onClose: () => void, onRestored: (page: object) => void}} props
 */
export default function RevisionsDrawer({ page, onClose, onRestored }) {
  const { success, error: toastError } = useToast();
  const [state, setState] = useState({ status: 'loading', items: [] });
  const [openId, setOpenId] = useState(null);
  const [pending, setPending] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const load = useCallback(async () => {
    setState({ status: 'loading', items: [] });
    try {
      const res = await api.get(`/admin/pages/${page.id}/revisions`);
      const items = Array.isArray(res?.data?.items) ? res.data.items : [];
      setState({ status: 'ready', items: items.slice(0, 10) });
    } catch (err) {
      setState({ status: 'error', items: [], message: err.message });
    }
  }, [page.id]);

  useEffect(() => { load(); }, [load]);

  const restore = async () => {
    if (!pending) return;
    setRestoring(true);
    setRestoreError('');
    try {
      const res = await api.post(`/admin/pages/${page.id}/restore/${pending.id}`, {});
      success('تمت استعادة النسخة');
      setPending(null);
      onRestored(res?.data);
    } catch (err) {
      const f = fieldErrors(err);
      setRestoreError(f.body || f.title || err.message || 'تعذرت استعادة النسخة');
      toastError(f.body || f.title || err.message || 'تعذرت استعادة النسخة');
      setPending(null);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Drawer isOpen onClose={onClose} title="السجل" id="page-revisions">
      <div className={styles.revisions}>
        <p className={styles.helpNote}>آخر 10 نسخ محفوظة من صفحة «{page.title}». الاستعادة تحفظ النص الحالي كنسخة أيضًا.</p>
        {restoreError && <p className={styles.revError} role="alert">{restoreError}</p>}

        {state.status === 'loading' && (
          <div aria-busy="true"><Skeleton height="64px" /><Skeleton height="64px" /></div>
        )}
        {state.status === 'error' && <ErrorState message={state.message} onRetry={load} />}
        {state.status === 'ready' && state.items.length === 0 && <p className={styles.helpNote}>لا توجد نسخ سابقة بعد.</p>}
        {state.status === 'ready' && (
          <ul className={styles.revList}>
            {state.items.map((r) => (
              <li key={r.id} className={styles.revItem}>
                <div className={styles.revMeta}>
                  <DateText value={r.created_at} withTime />
                  <span>{r.body_length ?? (r.body || '').length} حرفًا</span>
                </div>
                <p className={styles.revTitle}>{r.title}</p>
                <div className={styles.revActions}>
                  <Button variant="secondary" size="sm" onClick={() => setOpenId(openId === r.id ? null : r.id)} aria-expanded={openId === r.id}>
                    {openId === r.id ? 'إخفاء المعاينة' : 'معاينة'}
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setPending(r)}>استعادة هذه النسخة</Button>
                </div>
                {openId === r.id && (
                  <div className={styles.revPreview} data-testid="revision-preview">
                    <PageBlocks blocks={parseBody(r.body || '')} lang="ar" />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(pending)}
        title="استعادة هذه النسخة"
        description="سيحل نص هذه النسخة محل النص الحالي، ويُحفظ النص الحالي في السجل. هل تريد المتابعة؟"
        confirmLabel="استعادة"
        cancelLabel="إلغاء"
        variant="warning"
        loading={restoring}
        onConfirm={restore}
        onClose={() => setPending(null)}
      />
    </Drawer>
  );
}
