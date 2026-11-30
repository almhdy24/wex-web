import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../../api/admin';
import { compressImage } from '../../utils/imageCompressor';
import {
  COMPRESS_ABOVE_BYTES, applyUploadResponse, enqueueFiles, hasActiveUploads, nextQueued, patchQueue, uploadErrorMessage,
} from './mediaLogic';

/**
 * Upload queue. One file per request, strictly one at a time (shared-hosting friendly), each with its own status.
 * Large photos are downscaled in the browser first. A storage-full error stops the rest of the queue.
 */
export default function useMediaUpload({ onUploaded, onIgnored } = {}) {
  const [queue, setQueue] = useState([]);
  const queueRef = useRef([]);
  const seq = useRef(1);
  const running = useRef(false);
  const cb = useRef({ onUploaded, onIgnored });
  cb.current = { onUploaded, onIgnored };
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const commit = useCallback((next) => {
    queueRef.current = typeof next === 'function' ? next(queueRef.current) : next;
    if (alive.current) setQueue(queueRef.current);
  }, []);

  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      let item = nextQueued(queueRef.current);
      while (item && alive.current) {
        commit((l) => patchQueue(l, item.key, { status: 'uploading', error: null }));
        let failedStorage = false;
        try {
          let file = item.file;
          if (file.size > COMPRESS_ABOVE_BYTES && file.type !== 'image/gif') {
            try { file = await compressImage(file, 2000, 0.85); } catch { /* keep the original */ }
          }
          const fd = new FormData();
          fd.append('files[]', file, file.name || 'photo.jpg');
          const res = await adminApi.uploadMedia(fd);
          commit((l) => applyUploadResponse(l, item.key, res?.data));
          const done = queueRef.current.find((i) => i.key === item.key);
          if (done?.asset) cb.current.onUploaded?.(done.asset, done);
        } catch (e) {
          failedStorage = Boolean(e?.fields?.storage);
          commit((l) => patchQueue(l, item.key, { status: 'error', error: uploadErrorMessage(e) }));
        }
        item = failedStorage ? null : nextQueued(queueRef.current);
      }
    } finally {
      running.current = false;
    }
  }, [commit]);

  const addFiles = useCallback((files) => {
    const r = enqueueFiles(queueRef.current, files, seq.current);
    seq.current = r.nextSeq;
    if (r.ignored > 0) cb.current.onIgnored?.(r.ignored);
    if (r.capped > 0) cb.current.onCapped?.(r.capped);
    commit(r.list);
    pump();
  }, [commit, pump]);

  const retry = useCallback((key) => {
    commit((l) => patchQueue(l, key, { status: 'queued', error: null }));
    pump();
  }, [commit, pump]);

  const dismiss = useCallback((key) => commit((l) => l.filter((i) => i.key !== key)), [commit]);
  const clearFinished = useCallback(() => commit((l) => l.filter((i) => i.status === 'queued' || i.status === 'uploading')), [commit]);

  return { queue, addFiles, retry, dismiss, clearFinished, busy: hasActiveUploads(queue) };
}
