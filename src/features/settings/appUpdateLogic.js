// App update settings (min_supported_version, latest_version, store_url). Mirrors wex-api AppConfigSettingsRequest.

export const VERSION_MSG = 'أدخل رقم الإصدار بالصيغة 1.2.3.';
export const STORE_URL_MSG = 'رابط المتجر غير صالح: يجب أن يبدأ بالرمز https:// أو اتركه فارغاً.';
export const DEFAULT_VERSION = '1.0.0';

export const isVersion = (v) => /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(v ?? '').trim());
export const isHttpsUrl = (v) => {
  const s = String(v ?? '').trim();
  if (s.length > 255 || !/^https:\/\/[^\s/]+(\/\S*)?$/i.test(s)) return false;
  try { return Boolean(new URL(s).hostname); } catch { return false; }
};

/** -1, 0, 1 for two valid x.y.z strings. */
export function compareVersions(a, b) {
  const pa = String(a).trim().split('.').map(Number);
  const pb = String(b).trim().split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

export function appUpdateFromSettings(s) {
  return {
    min_supported_version: String(s?.min_supported_version ?? DEFAULT_VERSION),
    latest_version: String(s?.latest_version ?? s?.min_supported_version ?? DEFAULT_VERSION),
    store_url: String(s?.store_url ?? ''),
  };
}

const KEYS = ['min_supported_version', 'latest_version', 'store_url'];

/** Only the keys the admin changed, trimmed. */
export function appUpdatePayload(form, original) {
  const out = {};
  KEYS.forEach((k) => { if (String(form[k]).trim() !== String(original[k]).trim()) out[k] = String(form[k]).trim(); });
  return out;
}

/** Errors for the changed keys only (an untouched legacy value never blocks saving another key). */
export function validateAppUpdate(form, original) {
  const errors = {};
  const changed = appUpdatePayload(form, original);
  ['min_supported_version', 'latest_version'].forEach((k) => { if (k in changed && !isVersion(changed[k])) errors[k] = VERSION_MSG; });
  if ('store_url' in changed && changed.store_url !== '' && !isHttpsUrl(changed.store_url)) errors.store_url = STORE_URL_MSG;
  return errors;
}

/** The min is above the latest the clients would see (typed value when valid, else the stored one). */
export function orderWarning(form, original) {
  const min = isVersion(form.min_supported_version) ? form.min_supported_version.trim() : null;
  const latest = isVersion(form.latest_version) ? form.latest_version.trim() : (isVersion(original.latest_version) ? original.latest_version.trim() : null);
  if (!min || !latest || compareVersions(min, latest) <= 0) return null;
  return `الحد الأدنى المدعوم (${min}) أعلى من أحدث إصدار (${latest}). سيرفض الخادم هذا الحفظ.`;
}

/** Raising the minimum forces every older install to update. */
export const raisesMin = (form, original) => isVersion(form.min_supported_version) && isVersion(original.min_supported_version)
  && compareVersions(form.min_supported_version, original.min_supported_version) > 0;
