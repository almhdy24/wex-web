import { t } from '../../../utils/strings';
import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../../../api/admin';
import { describeApiError } from '../../../api/errorMapper';
import { useToast } from '../../../context/ToastContext';
import { shouldAutosave, statusAfterSave } from './autosaveGuard';
import { buildProductPayload, validateProduct, classifySaveError, firstErrorKey } from './payload';

const AUTOSAVE_MS = 25000;
const clock = () => new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });

/**
 * Save pipeline: client validation -> create/PATCH -> image sync -> navigate, plus silent server autosave
 * (is_draft) that only ever runs for new products or products that are already drafts (never unpublishes).
 */
export default function useProductSave({ form, fields, categoryId, privateKeys, pid, setPid, serverStatus, imgs, dirty, markClean, onDone, onFirstError, schemaReload, onStatus, onAutosaved }) {
  const { success, warning } = useToast();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [errors, setErrors] = useState({});
  const [savedAt, setSavedAt] = useState('');
  const [autosaveNote, setAutosaveNote] = useState('');
  const busy = useRef(false);
  const queued = useRef(null);
  const [autoBusy, setAutoBusy] = useState(false);

  const persist = useCallback(async (status) => {
    const payload = buildProductPayload(form, { fields, categoryId, status, editing: Boolean(pid) });
    const res = pid ? await adminApi.updateProduct(pid, payload) : await adminApi.createProduct(payload);
    const id = pid || res.data?.id;
    if (id && id !== pid) setPid(id);
    // keep the recorded server status in sync so autosave can never overwrite a published product
    serverStatus.current = statusAfterSave(status || form.status);
    onStatus?.(serverStatus.current);
    return id;
  }, [form, fields, categoryId, pid, setPid, serverStatus, onStatus]);

  const save = useCallback(async (status) => {
    if (busy.current) { queued.current = status; return; } // an autosave is in flight: run this save right after it
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // The shared network line (src/net) explains the state; the form only keeps what the user typed.
      setSaveError({ message: t('net.device_offline'), kind: 'offline' });
      return;
    }
    const draft = status === 'draft';
    const clientErrors = validateProduct(form, fields, { draft });
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      setSaveError({ message: 'راجع الحقول المحددة بالأحمر ثم احفظ مرة أخرى', kind: 'validation' });
      onFirstError(firstErrorKey(clientErrors, privateKeys), clientErrors);
      return;
    }
    busy.current = true;
    setSaving(true);
    setSaveError(null);
    setErrors({});
    try {
      const id = await persist(status);
      const failed = await imgs.sync(id);
      markClean();
      setSavedAt(clock());
      if (failed > 0) {
        warning(`تم حفظ الجهاز، وتعذر إكمال ${failed} من عمليات الصور.`);
        onDone({ id, stay: true });
      } else {
        success(draft ? 'تم حفظ المسودة' : status === 'published' ? 'تم نشر الجهاز' : 'تم حفظ الجهاز');
        onDone({ id, stay: draft });
      }
    } catch (err) {
      const info = classifySaveError(err, describeApiError, fields);
      setSaveError(info);
      if (Object.keys(info.fieldErrors).length) {
        setErrors(info.fieldErrors);
        onFirstError(firstErrorKey(info.fieldErrors, privateKeys), info.fieldErrors);
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, [form, fields, privateKeys, persist, imgs, markClean, onDone, onFirstError, success, warning]);

  const saveRef = useRef(save);
  saveRef.current = save;

  // Silent server autosave as draft.
  const canAuto = shouldAutosave({ dirty, saving, type: form.type, name: form.name, formStatus: form.status, pid, serverStatus: serverStatus.current });
  useEffect(() => {
    if (!canAuto) return undefined;
    const t = window.setTimeout(async () => {
      if (busy.current) return;
      if (Object.keys(validateProduct(form, fields, { draft: true })).length) return;
      busy.current = true;
      setAutoBusy(true);
      try {
        await persist('draft');
        serverStatus.current = 'draft';
        onAutosaved?.(form);
        setAutosaveNote('حفظ تلقائي كمسودة');
        setSavedAt(clock());
      } catch (e) {
        setAutosaveNote(e?.code === 'SCHEMA_OUTDATED' ? 'يلزم تحديث النموذج' : 'تعذر الحفظ التلقائي');
      } finally {
        busy.current = false;
        setAutoBusy(false);
        const q = queued.current;
        queued.current = null;
        if (q) window.setTimeout(() => saveRef.current?.(q), 0);
      }
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(t);
  }, [canAuto, form, fields, persist, serverStatus, onAutosaved]);

  return { save, saving: saving || autoBusy, saveError, setSaveError, errors, setErrors, savedAt, autosaveNote, schemaReload };
}
