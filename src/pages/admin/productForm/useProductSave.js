import { useCallback, useEffect, useRef, useState } from 'react';
import { useNetState, useNetRetry } from '../../../net/NetProvider.jsx';
import { isProblem } from '../../../net/monitor.js';
import { adminApi } from '../../../api/admin';
import { describeApiError } from '../../../api/errorMapper';
import { useToast } from '../../../context/ToastContext';
import { shouldAutosave, statusAfterSave } from './autosaveGuard';
import { buildProductPayload, validateProduct, validateOne, classifySaveError, firstErrorKey, missingForPublish } from './payload';
import { missingSummary } from '../../../utils/formValidation';

const AUTOSAVE_MS = 25000;
/** Waits before each automatic retry of a save that failed on the network (then every 2 minutes). */
export const RETRY_DELAYS_MS = [5000, 15000, 30000, 60000, 120000];
export const retryDelay = (attempt) => RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
const NET_TEXT = {
  offline: 'لم يُحفظ بعد: الهاتف غير متصل بالإنترنت. البيانات محفوظة على هذا الجهاز، ويُعاد الحفظ تلقائياً عند عودة الاتصال.',
  network: 'لم يُحفظ بعد: تعذر الوصول إلى الخادم. البيانات محفوظة على هذا الجهاز، ويُعاد الحفظ تلقائياً.',
};
const clock = () => new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });

/**
 * Save pipeline: client validation -> create/PATCH -> image sync -> navigate, plus silent server autosave
 * (is_draft) that only ever runs for new products or products that are already drafts (never unpublishes).
 */
export default function useProductSave({ form, fields, categoryId, privateKeys, pid, setPid, serverStatus, imgs, dirty, markClean, onDone, onFirstError, schemaReload, onStatus, onAutosaved, onSaved, addAnother }) {
  const { success, warning } = useToast();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [errors, setErrors] = useState({});
  const [attempted, setAttempted] = useState(false); // a Publish was tapped: the summary line and live recount start
  const [savedAt, setSavedAt] = useState('');
  const [autosaveNote, setAutosaveNote] = useState('');
  const busy = useRef(false);
  const queued = useRef(null);
  const [autoBusy, setAutoBusy] = useState(false);
  // automatic retry of a save that failed on the network: same status, backoff, and at once when the device is online
  const retry = useRef({ status: null, attempt: 0, timer: null });
  const saveLater = useRef(null);
  const cancelRetry = () => {
    if (retry.current.timer) window.clearTimeout(retry.current.timer);
    retry.current = { status: null, attempt: 0, timer: null };
  };
  const scheduleRetry = (status) => {
    if (retry.current.timer) window.clearTimeout(retry.current.timer);
    const attempt = retry.current.status === status ? retry.current.attempt : 0;
    const timer = window.setTimeout(() => saveLater.current?.(status, true), retryDelay(attempt));
    retry.current = { status, attempt: attempt + 1, timer };
  };
  useEffect(() => () => { if (retry.current.timer) window.clearTimeout(retry.current.timer); }, []);
  // Network State v3 decides when the connection is back (src/net); the pending save then runs at once,
  // and the retry button on the network line also retries it.
  const { kind: netKind } = useNetState();
  const prevNet = useRef(netKind);
  useEffect(() => {
    const was = prevNet.current;
    prevNet.current = netKind;
    if (isProblem(was) && !isProblem(netKind) && retry.current.status) saveLater.current?.(retry.current.status, true);
  }, [netKind]);
  useNetRetry(() => { if (retry.current.status) saveLater.current?.(retry.current.status, true); });

  const persist = useCallback(async (status) => {
    // a draft never needs a finished name: an empty or too short one gets a dated placeholder
    const named = status === 'draft' && form.name.trim().length < 3 ? { ...form, name: `مسودة ${clock()}` } : form;
    const payload = buildProductPayload(named, { fields, categoryId, status, editing: Boolean(pid) });
    const res = pid ? await adminApi.updateProduct(pid, payload) : await adminApi.createProduct(payload);
    const id = pid || res.data?.id;
    if (id && id !== pid) setPid(id);
    // keep the recorded server status in sync so autosave can never overwrite a published product
    serverStatus.current = statusAfterSave(status || form.status);
    onStatus?.(serverStatus.current);
    return id;
  }, [form, fields, categoryId, pid, setPid, serverStatus, onStatus]);

  const save = useCallback(async (status, automatic = false) => {
    if (busy.current) { queued.current = status; return; } // an autosave is in flight: run this save right after it
    if (!automatic) cancelRetry();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // nothing is lost: the local draft keeps the form, the 'online' event (or the timer) saves it again
      setSaveError({ message: NET_TEXT.offline, kind: 'offline' });
      scheduleRetry(status);
      return;
    }
    const draft = status === 'draft';
    if (draft && !form.type) {
      // nothing to file the draft under yet: it stays on this device (local draft) until a category is chosen
      markClean();
      success('حُفظت المسودة على هذا الجهاز. اختر الفئة لحفظها في الخادم');
      return;
    }
    // Save draft never blocks on validation; only a publish does, and it says exactly what is missing.
    const clientErrors = draft ? {} : validateProduct(form, fields, { draft: false });
    if (Object.keys(clientErrors).length) {
      setAttempted(true);
      setErrors(clientErrors);
      setSaveError(null); // the summary line next to the buttons says what is missing; no second red panel
      onFirstError(firstErrorKey(clientErrors, privateKeys), clientErrors);
      return;
    }
    busy.current = true;
    setSaving(true);
    setSaveError(null);
    setErrors({});
    try {
      const id = await persist(status);
      cancelRetry();
      const failed = await imgs.sync(id);
      markClean();
      setSavedAt(clock());
      if (failed > 0) {
        warning(`حُفظ الجهاز، وتعذر إكمال ${failed} من عمليات الصور.`);
        onDone({ id, stay: true });
      } else {
        onSaved?.(id, status);
        success(draft ? 'حُفظت المسودة' : status === 'published' ? 'نُشر الجهاز' : 'حُفظ الجهاز', undefined, status === 'published' ? { label: 'إضافة جهاز مشابه', onClick: () => addAnother?.(id) } : undefined);
        onDone({ id, stay: draft });
      }
    } catch (err) {
      const info = classifySaveError(err, describeApiError, fields);
      if (info.kind === 'network') {
        setSaveError({ ...info, message: navigator.onLine === false ? NET_TEXT.offline : NET_TEXT.network });
        scheduleRetry(status);
        return;
      }
      cancelRetry();
      setSaveError(info);
      if (Object.keys(info.fieldErrors).length) {
        setErrors(info.fieldErrors);
        onFirstError(firstErrorKey(info.fieldErrors, privateKeys), info.fieldErrors);
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, [form, fields, privateKeys, persist, imgs, markClean, onDone, onFirstError, onSaved, addAnother, success, warning]);

  /** Blur of one field: show its message (or clear it). Nothing runs while typing. */
  const validateField = useCallback((key) => {
    const msg = validateOne(form, fields, key);
    setErrors((p) => {
      if (!msg && !p[key]) return p;
      const n = { ...p };
      if (msg) n[key] = msg; else delete n[key];
      return n;
    });
  }, [form, fields]);

  const saveRef = useRef(save);
  saveRef.current = save;
  saveLater.current = (st, auto) => saveRef.current?.(st, auto);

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

  return { save, validateField, attempted, summary: missingSummary(missingForPublish(form, fields).length), saving: saving || autoBusy, saveError, setSaveError, errors, setErrors, savedAt, autosaveNote, schemaReload };
}
