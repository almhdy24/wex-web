import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../../../api/admin';
import { resolveImageUrl } from '../../../utils/formatters';
import { describeApiError } from '../../../api/errorMapper';
import { fromServerImages, moveItem, setCover, markDeleted, patchItem, planImageSync, liveItems, addLibraryItems } from './imageState';
import { thumbUrl } from '../../../features/media/mediaLogic';

let seq = 0;

/** Image list state + server sync. Uploads one file per request so each tile has its own status/error. */
export default function useImageList() {
  const [images, setImagesState] = useState([]);
  const ref = useRef([]);
  const setImages = useCallback((next) => {
    ref.current = typeof next === 'function' ? next(ref.current) : next;
    setImagesState(ref.current);
  }, []);
  useEffect(() => () => ref.current.forEach((i) => i.url?.startsWith('blob:') && URL.revokeObjectURL(i.url)), []);

  const load = useCallback((serverImages) => setImages(fromServerImages(serverImages, resolveImageUrl)), [setImages]);

  const addFiles = useCallback((files) => {
    setImages((l) => [...l, ...files.map((f) => ({ key: `q${++seq}`, file: f, url: URL.createObjectURL(f), status: 'queued', focal_x: 0.5, focal_y: 0.5 }))]);
  }, [setImages]);

  const addFromLibrary = useCallback((assets) => setImages((l) => addLibraryItems(l, assets, thumbUrl)), [setImages]);

  /** Library images attach in one JSON request ({media_ids}); the response rows come back in the same order. */
  const attachAll = async (pid, items) => {
    if (items.length === 0) return 0;
    setImages((l) => items.reduce((acc, it) => patchItem(acc, it.key, { status: 'uploading', error: null }), l));
    try {
      const res = await adminApi.attachProductMedia(pid, items.map((i) => i.mediaId));
      const rows = Array.isArray(res.data) ? res.data : [];
      setImages((l) => items.reduce((acc, it, n) => patchItem(acc, it.key, { id: rows[n]?.id, status: 'ready', error: null }), l));
      return 0;
    } catch (e) {
      const msg = describeApiError(e, 'تعذر إضافة الصور من المكتبة').message;
      setImages((l) => items.reduce((acc, it) => patchItem(acc, it.key, { status: 'error', error: msg }), l));
      return items.length;
    }
  };

  const uploadOne = async (pid, item) => {
    setImages((l) => patchItem(l, item.key, { status: 'uploading', error: null }));
    try {
      const fd = new FormData();
      fd.append('images[]', item.file, item.file.name || 'photo.jpg');
      const res = await adminApi.uploadProductImages(pid, fd);
      const made = Array.isArray(res.data) ? res.data[0] : res.data;
      setImages((l) => patchItem(l, item.key, { id: made?.id, status: 'ready', file: undefined, error: null }));
      return true;
    } catch (e) {
      setImages((l) => patchItem(l, item.key, { status: 'error', error: describeApiError(e, 'تعذر رفع الصورة', { context: 'upload' }).message }));
      return false;
    }
  };

  /** Runs the plan for a saved product: uploads, soft deletes, focal points, order + cover. Returns failures. */
  const sync = useCallback(async (pid) => {
    let failed = 0;
    const plan = planImageSync(ref.current);
    for (const it of plan.toUpload) {
      if (!(await uploadOne(pid, it))) failed += 1;
    }
    failed += await attachAll(pid, plan.toAttach);
    for (const it of plan.toDelete) {
      try { await adminApi.deleteProductImage(pid, it.id); setImages((l) => l.filter((x) => x.key !== it.key)); } catch { failed += 1; }
    }
    for (const it of plan.focal) {
      try { await adminApi.updateProductImage(pid, it.id, { focal_x: it.focal_x, focal_y: it.focal_y }); setImages((l) => patchItem(l, it.key, { focalDirty: false })); } catch { failed += 1; }
    }
    const ids = liveItems(ref.current).filter((i) => i.id).map((i) => i.id);
    if (ids.length > 1) { try { await adminApi.reorderProductImages(pid, ids); } catch { failed += 1; } }
    if (ids.length) { try { await adminApi.updateProductImage(pid, ids[0], { is_primary: true }); } catch { failed += 1; } }
    return failed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setImages]);

  const api = {
    addFiles,
    addFromLibrary,
    move: (from, to) => setImages((l) => moveItem(l, from, to)),
    cover: (key) => setImages((l) => setCover(l, key)),
    remove: (key) => setImages((l) => markDeleted(l, key, true)),
    undo: (key) => setImages((l) => markDeleted(l, key, false)),
    retry: (key) => setImages((l) => patchItem(l, key, { status: 'queued', error: null })),
    patch: (key, c) => setImages((l) => patchItem(l, key, c)),
  };
  // actionable changes only: a deleted never-uploaded file is nothing to save
  const dirty = images.some((i) => (i.deleted ? Boolean(i.id) : i.status === 'queued' || i.status === 'error') || i.focalDirty);
  return { images, api, load, sync, dirty, cover: liveItems(images)[0] || null };
}
