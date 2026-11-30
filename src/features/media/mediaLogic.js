// Pure media-library logic (no React): selection, upload queue, error mapping, usage lists, crop maths.
// Server contract: wex-api docs/openapi.yaml (admin-media). Hosting budget: docs/HOSTING-LIMITS.md.
import { describeApiError } from '../../api/errorMapper';

export const PAGE_SIZE = 24;
export const COMPRESS_ABOVE_BYTES = 1.5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 10;

/** Crop ratios per usage (width / height). */
export const USAGES = {
  product: { ratio: 4 / 3, label: '4:3', name: 'بطاقة الجهاز' },
  hero: { ratio: 16 / 9, label: '16:9', name: 'شريحة العرض الرئيسية' },
  promo: { ratio: 16 / 9, label: '16:9', name: 'العرض الترويجي' },
  brand: { ratio: 1, label: '1:1', name: 'الماركة' },
};

export const usageSpec = (usage) => USAGES[usage] || USAGES.product;

/** Best small URL for a grid tile: thumb, then card, then the w480/card variants, then the original. */
export function thumbUrl(asset) {
  if (!asset) return null;
  const v = asset.variants && typeof asset.variants === 'object' ? asset.variants : {};
  return asset.thumb_url || v.w480 || asset.card_url || v.card_webp || asset.url || null;
}

/** Larger URL for previews. */
export function previewUrl(asset) {
  if (!asset) return null;
  const v = asset.variants && typeof asset.variants === 'object' ? asset.variants : {};
  return v.w960 || asset.card_url || v.card_webp || asset.url || thumbUrl(asset);
}

/** Share of the image area that a cover-crop to `ratio` cuts away (0..1). Unknown size = 0. */
export function cropLoss(asset, ratio) {
  const w = Number(asset?.width);
  const h = Number(asset?.height);
  if (!w || !h || !ratio) return 0;
  const natural = w / h;
  const kept = natural > ratio ? ratio / natural : natural / ratio;
  return Math.max(0, Math.round((1 - kept) * 100) / 100);
}

export const cropWarning = (asset, ratio) => cropLoss(asset, ratio) >= 0.25;

export function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} بايت`;
  if (b < 1048576) return `${Math.round(b / 1024)} ك.ب`;
  return `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0)} م.ب`;
}

// ---- selection -------------------------------------------------------------

/**
 * Next selected ids after tapping `id`.
 * single: tapping selects only that one; tapping it again clears it.
 * multi: toggles; adding beyond `max` is ignored (caller shows the limit message).
 * @returns {number[]}
 */
export function toggleSelection(ids, id, { mode = 'single', max = Infinity } = {}) {
  const has = ids.includes(id);
  if (mode === 'single') return has ? [] : [id];
  if (has) return ids.filter((x) => x !== id);
  if (ids.length >= max) return ids;
  return [...ids, id];
}

export const selectionFull = (ids, mode, max) => mode === 'multi' && ids.length >= max;

/** Product form: how many more images can still be added. */
export const roomForProductImages = (liveCount) => Math.max(0, MAX_PRODUCT_IMAGES - liveCount);

/** Selected assets in tap order, looked up in everything loaded so far (selection survives search). */
export function resolveSelected(ids, known) {
  const by = new Map(known.map((a) => [a.id, a]));
  return ids.map((id) => by.get(id)).filter(Boolean);
}

// ---- upload queue ------------------------------------------------------------

/** status: queued | uploading | done | duplicate | error */
export function isImageFile(file) {
  return Boolean(file) && /^image\//i.test(file.type || '');
}

export function makeQueueItem(file, seq) {
  return { key: `u${seq}`, name: file.name || `صورة ${seq}`, file, status: 'queued', error: null, asset: null };
}

/** Splits dropped/picked files into queue items and a count of ignored non-images. */
export const MAX_QUEUE = 50; // hosting budget: at most 50 files waiting or uploading at a time (A41)

export function enqueueFiles(list, files, startSeq = 1) {
  const arr = Array.from(files || []);
  const images = arr.filter(isImageFile);
  const room = Math.max(0, MAX_QUEUE - list.filter((i) => i.status === 'queued' || i.status === 'uploading').length);
  const accepted = images.slice(0, room);
  const items = accepted.map((f, i) => makeQueueItem(f, startSeq + i));
  return { list: [...list, ...items], ignored: arr.length - images.length, capped: images.length - accepted.length, nextSeq: startSeq + accepted.length };
}

export const patchQueue = (list, key, changes) => list.map((i) => (i.key === key ? { ...i, ...changes } : i));
export const nextQueued = (list) => list.find((i) => i.status === 'queued') || null;
export const hasActiveUploads = (list) => list.some((i) => i.status === 'queued' || i.status === 'uploading');
export const queueSummary = (list) => ({
  total: list.length,
  done: list.filter((i) => i.status === 'done' || i.status === 'duplicate').length,
  failed: list.filter((i) => i.status === 'error').length,
  active: list.filter((i) => i.status === 'queued' || i.status === 'uploading').length,
});

/** Request failure -> a message that says what to do. Storage-full (422 fields.storage) shows the server text. */
export function uploadErrorMessage(err) {
  const fields = err?.fields || err?.errors || {};
  const pick = (v) => (Array.isArray(v) ? v[0] : v);
  if (fields.storage) return String(pick(fields.storage));
  if (err?.status === 413 || err?.code === 'PAYLOAD_TOO_LARGE') return 'حجم الصورة أكبر من المسموح. اختر صورة أصغر.';
  if (err?.status === 415) return 'نوع الملف غير مدعوم. استخدم صورة JPG أو PNG أو WebP.';
  if (err?.status === 429) {
    const s = err?.retryAfter;
    return s ? `محاولات رفع كثيرة. أعد المحاولة بعد ${Math.ceil(s / 60) || 1} دقيقة.` : 'محاولات رفع كثيرة. أعد المحاولة بعد قليل.';
  }
  if (err?.status === 0) return 'انقطع الاتصال أثناء الرفع. تحقق من الإنترنت وأعد المحاولة.';
  const first = fields.files || fields.file || fields.images || fields.size || fields.type;
  if (first) return String(pick(first));
  return describeApiError(err, 'تعذر رفع الصورة', { context: 'upload' }).message;
}

/**
 * Applies a successful POST /admin/media response ({items[{...,duplicate}], errors[{name,message}]}) to one queue item.
 * A 200/201 can still carry a per-file error (real MIME, 24 MP cap), so look at errors first.
 */
export function applyUploadResponse(list, key, data) {
  const item = list.find((i) => i.key === key);
  const errors = Array.isArray(data?.errors) ? data.errors : [];
  const items = Array.isArray(data?.items) ? data.items : [];
  if (items.length === 0) {
    const msg = errors.find((e) => e?.name === item?.name)?.message || errors[0]?.message || 'تعذر قبول هذه الصورة.';
    return patchQueue(list, key, { status: 'error', error: msg });
  }
  const asset = items[0];
  return patchQueue(list, key, { status: asset.duplicate ? 'duplicate' : 'done', asset, error: null, file: undefined });
}

// ---- usage (409 on delete) ---------------------------------------------------

/** Lines of the 409 body ("منتج: اسم") from error.fields.usage (array) or error.data.usage. */
export function usageLinesFromError(err) {
  const raw = err?.fields?.usage ?? err?.errors?.usage ?? err?.data?.usage ?? err?.data?.errors?.usage;
  if (Array.isArray(raw)) return raw.map((x) => (typeof x === 'string' ? x : [x?.type, x?.label].filter(Boolean).join(': '))).filter(Boolean);
  if (typeof raw === 'string' && raw) return [raw];
  return [];
}

export const isInUseConflict = (err) => err?.status === 409 || err?.code === 'CONFLICT';

/** 'مستخدمة في: منتج: A، عرض: B' */
export function usageSentence(lines, limit = 5) {
  if (!lines.length) return 'مستخدمة في محتوى آخر.';
  const shown = lines.slice(0, limit).join('، ');
  const more = lines.length > limit ? ` و${lines.length - limit} أخرى` : '';
  return `مستخدمة في: ${shown}${more}`;
}

/** Outcome of a delete attempt, for the UI: ok | in_use(lines) | error(message). */
export function classifyDeleteError(err) {
  if (isInUseConflict(err)) return { kind: 'in_use', lines: usageLinesFromError(err) };
  return { kind: 'error', message: describeApiError(err, 'تعذر حذف الصورة').message, err };
}

// ---- library helpers ---------------------------------------------------------

export const unusedAssets = (items) => items.filter((a) => a.in_use === false || (a.in_use === undefined && !a.usage_count));

export function altStatus(asset) {
  return asset?.alt_ar && asset.alt_ar.trim() ? 'ok' : 'missing';
}

/** Merge a freshly uploaded asset at the top without duplicating an id. */
export function prependUnique(items, asset) {
  return [asset, ...items.filter((a) => a.id !== asset.id)];
}

export function mergePage(items, page) {
  const seen = new Set(items.map((a) => a.id));
  return [...items, ...page.filter((a) => !seen.has(a.id))];
}
