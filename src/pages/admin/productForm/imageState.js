// Pure image-list state for the product form. Item: {key,id?,url,file?,status,error?,deleted?,focal_x,focal_y,focalDirty?}
// status: ready (server) | queued (local, not uploaded) | uploading | error.
// Deletes are soft until save; the first non-deleted item is the cover.
export const MAX_IMAGES = 10;

export const fromServerImages = (imgs = [], resolve = (p) => p) =>
  [...imgs]
    .sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((i) => ({
      key: `s${i.id}`, id: i.id, url: resolve(i.card_path || i.thumb_path || i.path), status: 'ready',
      focal_x: i.focal_x ?? 0.5, focal_y: i.focal_y ?? 0.5,
    }));

export const liveItems = (list) => list.filter((i) => !i.deleted);

export function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

export function setCover(list, key) {
  const i = list.findIndex((x) => x.key === key);
  return i <= 0 ? list : moveItem(list, i, 0);
}

export const markDeleted = (list, key, deleted = true) => list.map((i) => (i.key === key ? { ...i, deleted } : i));
export const patchItem = (list, key, changes) => list.map((i) => (i.key === key ? { ...i, ...changes } : i));

/** Library assets as queued items (no file): they are attached on save with media_ids. Already listed assets are skipped. */
export function addLibraryItems(list, assets, thumb = (a) => a.url) {
  const have = new Set(list.filter((i) => !i.deleted && i.mediaId).map((i) => i.mediaId));
  const fresh = assets.filter((a) => a?.id && !have.has(a.id));
  return [...list, ...fresh.map((a) => ({ key: `m${a.id}`, mediaId: a.id, url: thumb(a), status: 'queued', focal_x: 0.5, focal_y: 0.5 }))];
}

export const clamp01 = (n) => Math.min(1, Math.max(0, Math.round(n * 100) / 100));
export const nudgeFocal = (item, dx, dy) => ({ focal_x: clamp01((item.focal_x ?? 0.5) + dx), focal_y: clamp01((item.focal_y ?? 0.5) + dy), focalDirty: true });

/** What save must do: upload queued files, delete soft-deleted server images, focal patches, then order + cover. */
export function planImageSync(list) {
  return {
    toUpload: list.filter((i) => !i.deleted && i.file && i.status !== 'ready'),
    toAttach: list.filter((i) => !i.deleted && i.mediaId && !i.id && !i.file && i.status !== 'ready'),
    toDelete: list.filter((i) => i.deleted && i.id),
    focal: list.filter((i) => !i.deleted && i.id && i.focalDirty),
    orderKeys: liveItems(list).map((i) => i.key),
  };
}

/** Canvas-free helper for the 4:3 preview: CSS object-position from a focal point. */
export const focalToPosition = (x = 0.5, y = 0.5) => `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
