// Pure helpers for the hosting card and the media storage meter. Thresholds mirror wex-api HostingBudgetService
// (warn at 80%, uploads refused at 90%); budgets live in docs/HOSTING-LIMITS.md.
export const WARN_PERCENT = 80;
export const BLOCK_PERCENT = 90;
export const CRON_STALE_SECONDS = 3600;

/** ok | warning | blocked from a percentage (the server value is only trusted when the percent is missing). */
export function diskState(percent, serverState) {
  const p = Number(percent);
  if (!Number.isFinite(p)) return ['ok', 'warning', 'blocked'].includes(serverState) ? serverState : 'ok';
  if (p >= BLOCK_PERCENT) return 'blocked';
  if (p >= WARN_PERCENT) return 'warning';
  return 'ok';
}

export function diskMessage(state) {
  if (state === 'blocked') return 'المساحة شبه ممتلئة. رفع الصور متوقف حتى تحذف صوراً غير مستخدمة.';
  if (state === 'warning') return 'المساحة تقترب من الحد. احذف الصور غير المستخدمة قبل رفع المزيد.';
  return '';
}

export const clampPercent = (p) => Math.max(0, Math.min(100, Number(p) || 0));

export function ratioPercent(used, limit) {
  const l = Number(limit);
  if (!l || l <= 0) return 0;
  return clampPercent(Math.round((Number(used) / l) * 100));
}

/** Email quota state uses the same thresholds. */
export const quotaState = (used, limit) => diskState(ratioPercent(used, limit));

/** Cron tick age in seconds, or null when it never ran. */
export function cronAgeSeconds(lastTickAt, now = Date.now()) {
  if (!lastTickAt) return null;
  const t = Date.parse(lastTickAt);
  return Number.isFinite(t) ? Math.max(0, Math.round((now - t) / 1000)) : null;
}

/** stale when the API says so, when never ran, or when older than an hour. */
export function cronIsStale(cron, now = Date.now()) {
  if (!cron) return true;
  if (cron.stale === true) return true;
  const age = cronAgeSeconds(cron.last_tick_at, now);
  return age === null || age > CRON_STALE_SECONDS;
}

export function cronAgeText(seconds) {
  if (seconds === null) return 'لم يعمل بعد';
  if (seconds < 90) return 'قبل أقل من دقيقتين';
  const m = Math.round(seconds / 60);
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 48) return `قبل ${h} ساعة`;
  return `قبل ${Math.round(h / 24)} يوماً`;
}

/** Queue rows with a label, hiding nothing so an empty queue reads as 0. */
export function queueRows(queues = {}) {
  return [
    { key: 'email_pending', label: 'رسائل بريد في الانتظار', value: Number(queues.email_pending) || 0 },
    { key: 'push_pending', label: 'إشعارات في الانتظار', value: Number(queues.push_pending) || 0 },
    { key: 'reindex_pending', label: 'أجهزة بانتظار فهرسة البحث', value: Number(queues.reindex_pending) || 0 },
    { key: 'images_pending', label: 'صور بانتظار التصغير', value: Number(queues.images_pending) || 0 },
  ];
}
