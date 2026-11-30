/** Notification composer rules; mirrors wex-api PushAdminController::broadcast. */
export const SEGMENTS = {
  customers: 'جميع العملاء',
  'with-open-orders': 'العملاء ذوو الطلبات المفتوحة',
  all: 'الجميع (العملاء والإدارة)',
};

export function validateBroadcast({ title = '', body = '', link = '' }) {
  const e = {};
  const t = title.trim();
  const b = body.trim();
  const l = link.trim();
  if (!t) e.title = 'أدخل عنوان الإشعار.';
  else if (t.length > 120) e.title = 'العنوان يتجاوز 120 حرفاً.';
  if (!b) e.body = 'أدخل نص الإشعار.';
  else if (b.length > 500) e.body = 'النص يتجاوز 500 حرف.';
  if (l && (!l.startsWith('/') || l.startsWith('//'))) e.link = 'الرابط مسار داخلي يبدأ بعلامة / مثل /notifications.';
  return e;
}

// ---- Idempotency lifecycle (API 1.12) ----------------------------------------------------------

function randomKey() {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID().replace(/-/g, '');
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`.padEnd(16, '0');
}

/** Body of a broadcast, the same object for the preview and the real send. */
export function broadcastPayload({ title = '', body = '', link = '', segment = 'customers' }) {
  return { title: title.trim(), body: body.trim(), link: link.trim() || '/notifications', segment };
}

/**
 * One composition = one key (8-64 chars of [A-Za-z0-9_-], valid 24 h on the server).
 * - begin(payload): a fresh key for a new composition, the SAME key for a retry of the same body;
 * - a changed body after a definitive failure gets a new key; after an ambiguous failure (timeout, 5xx,
 *   409 CONFLICT = still running) the key is kept, because the first send may have gone out;
 * - 409 IDEMPOTENCY_KEY_REUSED: that key was spent on another body, the next attempt gets a new key;
 * - success ends the composition (the form is cleared and the next one starts clean).
 */
export function createBroadcastSession(makeKey = randomKey) {
  let current = null; // { signature, key }
  let ambiguous = false;
  return {
    begin(payload) {
      const signature = JSON.stringify(payload);
      if (!current || (current.signature !== signature && !ambiguous)) current = { signature, key: makeKey() };
      return current.key;
    },
    reportError(error) {
      const code = error?.code;
      const status = error?.status;
      if (code === 'IDEMPOTENCY_KEY_REUSED') {
        current = null;
        ambiguous = false;
        return 'reused';
      }
      if (code === 'CONFLICT') {
        ambiguous = true;
        return 'running';
      }
      ambiguous = status === 0 || status === 408 || status === 504 || (typeof status === 'number' && status >= 500);
      if (!ambiguous && typeof status === 'number' && status >= 400) current = null;
      return ambiguous ? 'unknown' : 'failed';
    },
    reportSuccess() {
      current = null;
      ambiguous = false;
    },
    reset() {
      current = null;
      ambiguous = false;
    },
    hasKey() {
      return current !== null;
    },
  };
}

/** Message for a failed real send; null means use the generic API error mapping. */
export function broadcastErrorMessage(outcome) {
  if (outcome === 'reused') return 'تعذر إرسال هذه المسودة لأن مفتاحها استُخدم مع نص مختلف. راجع النص ثم أعد الإرسال.';
  if (outcome === 'running') return 'الإرسال السابق ما زال قيد التنفيذ. انتظر قليلاً ثم أعد المحاولة، ولن يُرسَل الإشعار مرتين.';
  if (outcome === 'unknown') return 'لم يصل رد من الخادم وقد يكون الإشعار أُرسل. أعد المحاولة بالزر نفسه ولن يُرسَل مرتين.';
  return null;
}

/** Reads a dry-run response: {dry_run, segment, targeted_users, push_reachable_users}. Null when it is not one. */
export function readDryRun(res) {
  const d = res?.data;
  if (!d || typeof d !== 'object') return null;
  const targeted = Number(d.targeted_users);
  const reachable = Number(d.push_reachable_users);
  if (!Number.isFinite(targeted) || !Number.isFinite(reachable)) return null;
  return { targeted, reachable };
}

/** Confirm dialog text: the full body and the recipient counts from the preview. */
export function broadcastConfirmText({ title, body, segment }, summary) {
  const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
  return [
    `العنوان: ${title}`,
    `النص: ${body}`,
    `الفئة: ${SEGMENTS[segment] || segment}`,
    summary
      ? `سيُحتسب ${fmt(summary.targeted)} مستخدماً، منهم ${fmt(summary.reachable)} يصلهم الإشعار على أجهزتهم الآن.`
      : '',
    'لا يمكن سحب الإشعار بعد إرساله.',
  ].filter(Boolean).join('\n');
}
