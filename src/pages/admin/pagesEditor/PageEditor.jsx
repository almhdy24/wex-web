import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Braces, History, Save, Trash2 } from 'lucide-react';
import { api } from '../../../api/client';
import { fieldErrors } from '../../../api/errorMapper';
import { useToast } from '../../../context/ToastContext';
import Button from '../../../components/common/Button';
import Sheet from '../../../components/common/Sheet';
import ConfirmDialog from '../../../components/admin/ConfirmDialog';
import FieldError from '../../../components/admin/FieldError';
import StickyActionBar from '../../../components/admin/StickyActionBar';
import LeaveGuard from '../productForm/LeaveGuard';
import PolicyArticle from '../../../components/policy/PolicyArticle';
import { fillTokens, PAGE_BODY_MAX, PAGE_TITLE_MAX } from '../../../utils/storePage';
import {
  FORMAT_HELP, FORMAT_NOTE, LEGAL_BANNER, PROTECTED_HINT, PAGE_TOKENS, TOKEN_GROUPS, buildPayload, formFromPage, insertAtCursor,
  isDirty, isProtectedSlug, previewValues, validateForm,
} from './pagesLogic';
import { firstInvalidKey, focusInvalidField, calmServerMessage } from '../../../utils/formValidation';
import RevisionsDrawer from './RevisionsDrawer';
import styles from './PageEditor.module.css';

const NEW_TITLE = 'صفحة جديدة';
const ADMIN_ONLY_NOTE = 'التعديل متاح للمدير فقط';

/**
 * Editor of one stored page: Arabic text, optional English text, effective date, active switch, token picker, format
 * help, live preview (the same renderer as the storefront), API validation inline, leave confirmation, revisions
 * drawer, delete (unprotected pages only). One fixed action bar.
 * @param {{page: object|null, initialSlug?: string, values: Record<string, unknown>|null, isAdmin: boolean,
 *   onSaved: (page: object) => void, onClose: () => void, onDeleted: (page: object) => void}} props
 */
export default function PageEditor({ page, initialSlug = '', values, isAdmin, onSaved, onClose, onDeleted }) {
  const { success, error: toastError } = useToast();
  const isNew = !page;
  const original = useMemo(() => (page ? formFromPage(page) : { ...formFromPage(null), slug: initialSlug }), [page, initialSlug]);
  const [form, setForm] = useState(original);
  const [serverErrors, setServerErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [lang, setLang] = useState('ar');
  const [mode, setMode] = useState('edit');
  const [tokensOpen, setTokensOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const textRef = useRef(null);
  const selRef = useRef({ start: null, end: null });
  const caretRef = useRef(null);

  const slug = isNew ? form.slug.trim() : page.slug;
  const protectedPage = isProtectedSlug(slug);
  const dirty = isDirty(form, original);
  const clientErrors = useMemo(() => validateForm(form, { isNew, protectedPage }), [form, isNew, protectedPage]);
  // errors show after the person leaves a field or taps Save, never while typing
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);
  const shownClient = Object.fromEntries(Object.entries(clientErrors).filter(([k]) => attempted || touched[k]));
  const errors = { ...serverErrors, ...shownClient };
  const ID_KEY = { 'page-slug': 'slug', 'page-title': lang === 'en' ? 'title_en' : 'title', 'page-body': lang === 'en' ? 'body_en' : 'body', 'page-date': 'effective_date' };
  const onBlurField = (e) => { const k = ID_KEY[e.target?.id]; if (k) setTouched((t) => (t[k] ? t : { ...t, [k]: true })); };
  const bodyKey = lang === 'en' ? 'body_en' : 'body';
  const titleKey = lang === 'en' ? 'title_en' : 'title';
  const bodyValue = form[bodyKey];
  const readOnly = !isAdmin;
  const changed = isNew || isDirty(form, original);
  const savable = isAdmin && changed && !saving; // validation answers the tap instead of silently disabling the button

  const set = useCallback((key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setServerErrors((e) => (e[key] || e.page ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key && k !== 'page')) : e));
  }, []);

  // Auto-grow: the textarea is as tall as its text (never below 12 rows).
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || mode !== 'edit') return;
    el.style.blockSize = 'auto';
    if (el.scrollHeight) el.style.blockSize = `${el.scrollHeight}px`;
  }, [bodyValue, mode, lang]);

  // Put the caret after an inserted token once React has written the new text.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && caretRef.current !== null) {
      el.focus();
      el.setSelectionRange(caretRef.current, caretRef.current);
      selRef.current = { start: caretRef.current, end: caretRef.current };
      caretRef.current = null;
    }
  });

  const trackSelection = (e) => { selRef.current = { start: e.target.selectionStart, end: e.target.selectionEnd }; };

  const insertToken = (key) => {
    const token = `{{${key}}}`;
    const { start, end } = selRef.current;
    const next = insertAtCursor(bodyValue, start, end, token);
    caretRef.current = next.caret;
    set(bodyKey, next.value);
    setTokensOpen(false);
  };

  const save = async () => {
    if (!savable) return;
    if (Object.keys(clientErrors).length) {
      setAttempted(true);
      const key = firstInvalidKey(clientErrors, ['slug', 'title', 'title_en', 'body', 'body_en', 'effective_date']);
      const id = Object.keys(ID_KEY).find((i) => ID_KEY[i] === key);
      window.setTimeout(() => focusInvalidField(id || key), 30);
      return;
    }
    setSaving(true);
    setServerErrors({});
    try {
      const body = buildPayload(form, original, isNew);
      const res = isNew ? await api.post('/admin/pages', body) : await api.patch(`/admin/pages/${page.id}`, body);
      success(isNew ? 'أُنشئت الصفحة' : 'حُفظت الصفحة');
      onSaved(res?.data || { ...(page || {}), ...body });
    } catch (err) {
      const found = fieldErrors(err);
      if (Object.keys(found).length) setServerErrors(found);
      else toastError(calmServerMessage(err.message));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api.delete(`/admin/pages/${page.id}`);
      success('حُذفت الصفحة');
      setConfirmDelete(false);
      onDeleted(page);
    } catch (err) {
      const found = fieldErrors(err);
      setConfirmDelete(false);
      if (found.page) setServerErrors({ page: found.page });
      else toastError(err.message || 'تعذر حذف الصفحة');
    } finally {
      setDeleting(false);
    }
  };

  const requestClose = () => (dirty ? setConfirmLeave(true) : onClose());

  const demoValues = useMemo(() => previewValues(values, lang), [values, lang]);
  const previewPage = {
    title: form[titleKey] || (lang === 'en' ? '' : form.title),
    body: fillTokens(bodyValue, demoValues),
    effective_date: form.effective_date || null,
    updated_at: page?.updated_at || null,
    lang,
  };
  const englishMissing = lang === 'en' && !form.body_en.trim();
  const titleText = isNew ? NEW_TITLE : page.title;

  return (
    <div className={styles.editor} onBlur={onBlurField}>
      <LeaveGuard when={dirty} message="توجد تغييرات غير محفوظة" />

      <div className={styles.head}>
        <button type="button" className={styles.backBtn} onClick={requestClose} aria-label="العودة إلى قائمة الصفحات">
          <ArrowRight size={20} aria-hidden="true" />
        </button>
        <div className={styles.headText}>
          <h2 className={styles.heading}>{titleText}</h2>
          <span className={styles.slug} dir="ltr"><bdi>/{slug || '...'}</bdi></span>
        </div>
        {protectedPage && <span className={styles.protectedBadge}>محمية</span>}
      </div>

      {readOnly && <p className={styles.notice} role="note">{ADMIN_ONLY_NOTE}</p>}
      <p className={styles.banner} role="note">{LEGAL_BANNER}</p>
      <FieldError message={errors.page} />

      <div className={styles.tabs} role="tablist" aria-label="لغة النص">
        <button type="button" role="tab" aria-selected={lang === 'ar'} className={styles.tab} onClick={() => setLang('ar')}>العربية</button>
        <button type="button" role="tab" aria-selected={lang === 'en'} className={styles.tab} onClick={() => setLang('en')}>الإنجليزية، اختياري</button>
      </div>

      {isNew && lang === 'ar' && (
        <div className={styles.field}>
          <label htmlFor="page-slug" className={styles.label}>معرّف الرابط</label>
          <input id="page-slug" className={styles.input} dir="ltr" value={form.slug} onChange={(e) => set('slug', e.target.value)} aria-invalid={Boolean(errors.slug)} autoCapitalize="none" spellCheck={false} />
          <FieldError message={errors.slug} />
        </div>
      )}

      <div className={styles.field}>
        <label htmlFor="page-title" className={styles.label}>{lang === 'en' ? 'العنوان بالإنجليزية' : 'عنوان الصفحة'}</label>
        <input
          id="page-title"
          className={styles.input}
          dir={lang === 'en' ? 'ltr' : 'rtl'}
          value={form[titleKey]}
          maxLength={PAGE_TITLE_MAX + 20}
          disabled={readOnly}
          onChange={(e) => set(titleKey, e.target.value)}
          aria-invalid={Boolean(errors[titleKey])}
        />
        <FieldError message={errors[titleKey]} />
      </div>

      <div className={styles.modeRow}>
        <div className={styles.tabs} role="tablist" aria-label="طريقة العرض">
          <button type="button" role="tab" aria-selected={mode === 'edit'} className={styles.tab} onClick={() => setMode('edit')}>تحرير</button>
          <button type="button" role="tab" aria-selected={mode === 'preview'} className={styles.tab} onClick={() => setMode('preview')}>معاينة</button>
        </div>
        {mode === 'edit' && !readOnly && (
          <button type="button" className={styles.toolBtn} onClick={() => setTokensOpen(true)}>
            <Braces size={18} aria-hidden="true" />
            <span>إدراج رمز</span>
          </button>
        )}
      </div>

      {mode === 'edit' && (
        <div className={styles.field}>
          <label htmlFor="page-body" className={styles.label}>{lang === 'en' ? 'النص بالإنجليزية' : 'نص الصفحة'}</label>
          <textarea
            id="page-body"
            ref={textRef}
            className={styles.textarea}
            dir={lang === 'en' ? 'ltr' : 'rtl'}
            rows={12}
            value={bodyValue}
            disabled={readOnly}
            onChange={(e) => { set(bodyKey, e.target.value); trackSelection(e); }}
            onSelect={trackSelection}
            onBlur={trackSelection}
            aria-invalid={Boolean(errors[bodyKey])}
            aria-describedby="page-body-count"
          />
          <div className={styles.counterRow}>
            <FieldError message={errors[bodyKey]} />
            <span id="page-body-count" className={`${styles.counter} ${bodyValue.length > PAGE_BODY_MAX ? styles.counterOver : ''}`} dir="ltr">{bodyValue.length}/{PAGE_BODY_MAX}</span>
          </div>
          <details className={styles.help}>
            <summary className={styles.helpSummary}>صيغة الكتابة</summary>
            <ul className={styles.helpList}>
              {FORMAT_HELP.map((h) => (
                <li key={h.text}>{h.code ? <bdi dir="ltr" className={styles.code}>{h.code}</bdi> : null} {h.text}</li>
              ))}
            </ul>
            <p className={styles.helpNote}>{FORMAT_NOTE}</p>
          </details>
        </div>
      )}

      {mode === 'preview' && (
        <div className={styles.preview} data-testid="page-preview">
          <p className={styles.previewNote}>معاينة بقيم تجريبية. رموز المتجر تظهر بين أقواس، وبيانات السياسات من الإعدادات.</p>
          {englishMissing && <p className={styles.previewNote}>لا يوجد نص إنجليزي، فيرى الزوار النسخة العربية.</p>}
          <PolicyArticle
            page={previewPage}
            formSlot={<p className={styles.formPlaceholder}>يظهر هنا نموذج حذف الحساب.</p>}
          />
        </div>
      )}

      <div className={styles.metaGrid}>
        <div className={styles.field}>
          <label htmlFor="page-date" className={styles.label}>تاريخ السريان</label>
          <input id="page-date" type="date" className={styles.input} dir="ltr" value={form.effective_date} disabled={readOnly} onChange={(e) => set('effective_date', e.target.value)} aria-invalid={Boolean(errors.effective_date)} />
          <FieldError message={errors.effective_date} />
        </div>
        <div className={styles.field}>
          <span className={styles.label} id="page-active-label">حالة الصفحة</span>
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              role="switch"
              className={styles.switchInput}
              checked={form.is_active}
              disabled={protectedPage || readOnly}
              aria-labelledby="page-active-label"
              onChange={(e) => set('is_active', e.target.checked)}
            />
            <span>{form.is_active ? 'فعّالة' : 'معطّلة'}</span>
          </label>
          {protectedPage && <p className={styles.hintText}>{PROTECTED_HINT}</p>}
          <FieldError message={errors.is_active} />
        </div>
      </div>

      {!readOnly && (
      <StickyActionBar
        ariaLabel="إجراءات الصفحة"
        primary={(
          <Button variant="primary" icon={Save} onClick={save} disabled={!savable} loading={saving}>
            {isNew ? 'إنشاء الصفحة' : 'حفظ التغييرات'}
          </Button>
        )}
        secondary={[
          !isNew && isAdmin ? (
            <Button key="rev" variant="secondary" icon={History} onClick={() => setRevisionsOpen(true)}>السجل</Button>
          ) : null,
          !isNew && !protectedPage && isAdmin ? (
            <Button key="del" variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)}>حذف</Button>
          ) : null,
        ].filter(Boolean)}
      />
      )}

      <Sheet isOpen={tokensOpen} onClose={() => setTokensOpen(false)} title="إدراج رمز">
        <div className={styles.tokenSheet}>
          {TOKEN_GROUPS.map((g) => (
            <section key={g.id} aria-label={g.label} className={styles.tokenGroup}>
              <h3 className={styles.tokenGroupTitle}>{g.label}</h3>
              <ul className={styles.tokenList}>
                {PAGE_TOKENS.filter((t) => t.group === g.id).map((t) => (
                  <li key={t.key}>
                    <button type="button" className={styles.tokenOption} onClick={() => insertToken(t.key)}>
                      <bdi dir="ltr" className={styles.code}>{`{{${t.key}}}`}</bdi>
                      <span className={styles.tokenDesc}>{t.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Sheet>

      {revisionsOpen && (
        <RevisionsDrawer
          page={page}
          onClose={() => setRevisionsOpen(false)}
          onRestored={(restored) => { setRevisionsOpen(false); onSaved(restored); }}
        />
      )}

      <ConfirmDialog
        isOpen={confirmLeave}
        title="مغادرة الصفحة"
        description="توجد تغييرات غير محفوظة وستفقد عند المغادرة."
        confirmLabel="مغادرة"
        cancelLabel="البقاء"
        variant="warning"
        onConfirm={() => { setConfirmLeave(false); onClose(); }}
        onClose={() => setConfirmLeave(false)}
      />
      <ConfirmDialog
        isOpen={confirmDelete}
        title="حذف الصفحة"
        description={`هل تريد حذف صفحة «${page?.title || ''}» نهائيًا؟ لن تظهر للزوار بعد ذلك.`}
        confirmLabel="حذف الصفحة"
        cancelLabel="إلغاء"
        variant="danger"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}
