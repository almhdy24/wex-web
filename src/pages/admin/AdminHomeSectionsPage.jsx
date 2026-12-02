import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Skeleton from '../../components/common/Skeleton';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import FieldError from '../../components/admin/FieldError';
import useServerErrors from '../../hooks/useServerErrors';
import { SOURCES, TYPE_CHOICES, sourceLabel, normalizeSection, sectionPayload } from '../../features/homeSections/homeSectionsLogic';
import styles from './AdminHomeSectionsPage.module.css';

export default function AdminHomeSectionsPage() {
  const { success, error: toastError } = useToast();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    source: 'newest',
    source_value: '',
    limit: 8,
    is_active: true,
  });
  const srv = useServerErrors(formData);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sectionToDelete, setSectionToDelete] = useState(null);

  const fetchSections = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/home-sections');
      setSections(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.message || 'تعذر تحميل ترتيب الصفحة الرئيسية');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const handleAddNew = () => {
    setEditingSection(null);
    setFormData({
      title: '',
      source: 'newest',
      source_value: '',
      limit: 8,
      is_active: true,
    });
    setModalOpen(true);
  };

  const handleEdit = (sec) => {
    setEditingSection(sec);
    const n = normalizeSection(sec);
    setFormData({
      title: n.title || '',
      source: n.source,
      source_value: n.source_value || '',
      limit: n.limit || 8,
      is_active: Boolean(n.is_active),
    });
    setModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toastError('عنوان القسم مطلوب');
      return;
    }
    const body = sectionPayload(formData, editingSection);
    try {
      if (editingSection) {
        await api.patch(`/admin/home-sections/${editingSection.id}`, body);
        success('تم تحديث القسم بنجاح');
      } else {
        await api.post('/admin/home-sections', body);
        success('تمت إضافة القسم بنجاح');
      }
      setModalOpen(false);
      fetchSections();
    } catch (err) {
      if (srv.capture(err)) return;
      toastError(err.message || 'فشل حفظ القسم');
    }
  };

  const handleToggleActive = async (sec) => {
    try {
      await api.patch(`/admin/home-sections/${sec.id}/toggle`);
      success(sec.is_active ? 'تم إخفاء القسم' : 'تم تفعيل القسم');
      fetchSections();
    } catch (err) {
      toastError(err.message || 'فشل تغيير حالة القسم');
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const newSections = [...sections];
    const temp = newSections[index];
    newSections[index] = newSections[targetIndex];
    newSections[targetIndex] = temp;

    setSections(newSections);
    try {
      const ids = newSections.map((s) => s.id);
      await api.post('/admin/home-sections/reorder', { ids });
      success('تم تحديث ترتيب الأقسام');
    } catch (err) {
      toastError(err.message || 'فشل تحديث الترتيب');
      fetchSections();
    }
  };

  const handleDeleteRequest = (sec) => {
    setSectionToDelete(sec);
    setDeleteDialogOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!sectionToDelete) return;
    try {
      await api.delete(`/admin/home-sections/${sectionToDelete.id}`);
      success('تم حذف القسم بنجاح');
      setDeleteDialogOpen(false);
      setSectionToDelete(null);
      fetchSections();
    } catch (err) {
      toastError(err.message || 'فشل حذف القسم');
    }
  };

  return (
    <Page className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>ترتيب الصفحة الرئيسية</h1>
          <p className={styles.subtitle}>صفوف المنتجات التي تظهر في الصفحة الرئيسية للموقع، بالترتيب الذي تراه هنا. التطبيق لا يعرضها بعد.</p>
        </div>
        <Button variant="primary" onClick={handleAddNew}>
          <Plus size={16} />
          <span>إضافة قسم جديد</span>
        </Button>
      </div>

      <div className={styles.titleDivider} aria-hidden="true" />

      {loading ? (
        <div className={styles.loadingGrid}>
          <Skeleton height="80px" borderRadius="var(--radius-lg)" />
          <Skeleton height="80px" borderRadius="var(--radius-lg)" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchSections} />
      ) : (
        <div className={styles.sectionsList}>
          {sections.map((sec, idx) => (
            <div key={sec.id} className={`${styles.secCard} ${!sec.is_active ? styles.secInactive : ''}`}>
              <div className={styles.secInfo}>
                <div className={styles.secTop}>
                  <h3 className={styles.secTitle}>{sec.title}</h3>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(sec)}
                    className={`${styles.togglePill} ${sec.is_active ? styles.toggleActive : styles.toggleInactive}`}
                  >
                    {sec.is_active ? 'نشط' : 'مخفي'}
                  </button>
                </div>

                <div className={styles.secMeta}>
                  <span className={styles.metaBadge}>
                    المصدر: {sourceLabel(normalizeSection(sec).source)}
                    {sec.source_value ? <> (<bdi dir="ltr">{normalizeSection(sec).source_value}</bdi>)</> : ''}
                  </span>
                  <span className={styles.metaBadge}>الحد الأقصى: {sec.limit} أجهزة</span>
                </div>
              </div>

              <div className={styles.secActions}>
                <div className={styles.reorderBtns}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, 'up')}
                    className={styles.iconBtn}
                    title="تحريك لأعلى"
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => handleMove(idx, 'down')}
                    className={styles.iconBtn}
                    title="تحريك لأسفل"
                  >
                    <ArrowDown size={16} />
                  </button>
                </div>

                <div className={styles.crudBtns}>
                  <button type="button" onClick={() => handleEdit(sec)} className={styles.iconBtn} title="تعديل">
                    <Edit2 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(sec)}
                    className={`${styles.iconBtn} ${styles.deleteBtn}`}
                    title="حذف"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSection ? 'تعديل القسم' : 'إضافة قسم رئيسي جديد'}
      >
        <form onSubmit={handleFormSubmit} className={styles.modalForm}>
          <FieldError message={srv.errors._form} />
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>عنوان القسم الظاهر للعميل *</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="مثال: أحدث أجهزة اللابتوب"
              className={styles.formInput}
            />
            <FieldError message={srv.errors.title} />
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>مصدر المنتجات</label>
              <select
                value={formData.source}
                onChange={(e) => setFormData({ ...formData, source: e.target.value, source_value: e.target.value === 'type' ? 'laptop' : '' })}
                className={styles.formSelect}
              >
                {SOURCES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.formRow}>
            {formData.source === 'type' ? (
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>نوع الجهاز</label>
                <select
                  value={formData.source_value || 'laptop'}
                  onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                  className={styles.formSelect}
                >
                  {TYPE_CHOICES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            ) : null}
            {formData.source === 'category' ? (
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>معرّف القسم</label>
                <input
                  type="text"
                  dir="ltr"
                  value={formData.source_value}
                  onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                  placeholder="معرّف القسم كما يظهر في الرابط"
                  className={styles.formInput}
                  style={{ textAlign: 'start' }}
                />
              </div>
            ) : null}

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>عدد الأجهزة المعروضة</label>
              <input
                type="number"
                min="1"
                max="24"
                value={formData.limit}
                onChange={(e) => setFormData({ ...formData, limit: parseInt(e.target.value, 10) || 8 })}
                className={styles.formInput}
              />
            </div>
          </div>

          <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              />
              <span>تفعيل القسم وعرضه في الصفحة الرئيسية</span>
            </label>
          </div>

          <div className={styles.modalActions}>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" variant="primary">
              حفظ القسم
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title="تأكيد حذف القسم"
        message="هل أنت متأكد من حذف هذا القسم من الصفحة الرئيسية؟"
        confirmText="حذف القسم"
        cancelText="إلغاء"
        variant="danger"
        onConfirm={handleExecuteDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setSectionToDelete(null);
        }}
      />
    </Page>
  );
}
