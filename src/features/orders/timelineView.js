import { eventMeta, statusMeta } from './eventTypes';
import { formatKhartoumStamp } from './orderCsv';
import { relativeTimeAr } from '../../utils/relativeTimeAr';

const DAY_MS = 24 * 3600 * 1000;

export function actorLabel(ev) {
  if (ev?.actor_type === 'customer') return 'العميل';
  if (ev?.actor_type === 'staff') return (ev.actor_name && String(ev.actor_name).trim()) || 'فريق المتجر';
  return 'النظام';
}

/** One-line description: the stored note when there is one, a from/to line for a generic change, else the type's default. */
export function describeEvent(ev, meta = eventMeta(ev?.type || ev?.event_type)) {
  const note = String(ev?.note || '').trim();
  if (note) return note;
  if (meta.key === 'status_changed' && ev?.from_status && ev?.to_status) {
    return `من «${statusMeta(ev.from_status).label}» إلى «${statusMeta(ev.to_status).label}».`;
  }
  return meta.text || '';
}

/**
 * Rows for the admin timeline: newest first, the newest one is the current state.
 * relative is always set; absolute (YYYY-MM-DD HH:mm, 24h, Khartoum, Western digits) is set too and
 * `showAbsolute` is true when the event is older than one day (otherwise the UI reveals it on tap).
 */
export function buildTimelineRows(timeline, now = Date.now()) {
  const list = Array.isArray(timeline) ? [...timeline] : [];
  list.sort((a, b) => {
    const d = new Date(b?.created_at).getTime() - new Date(a?.created_at).getTime();
    if (Number.isFinite(d) && d !== 0) return d;
    return Number(b?.id || 0) - Number(a?.id || 0);
  });
  return list.map((ev, i) => {
    const meta = eventMeta(ev?.type || ev?.event_type);
    const t = new Date(ev?.created_at).getTime();
    return {
      key: ev?.id ?? `${i}`,
      meta,
      description: describeEvent(ev, meta),
      actor: actorLabel(ev),
      relative: relativeTimeAr(ev?.created_at, new Date(now)),
      absolute: formatKhartoumStamp(ev?.created_at),
      showAbsolute: Number.isFinite(t) && now - t > DAY_MS,
      current: i === 0,
    };
  });
}
