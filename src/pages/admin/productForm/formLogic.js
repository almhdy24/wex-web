// Name helpers of the product form (auto title, proper casing, typo and duplicate warnings) plus hasArabic.
// Validation, specs and payload live in payload.js and specModel.js.

export const hasArabic = (t) => /[؀-ۿ]/.test(String(t || ''));

// ---- Name building / typo guard -------------------------------------------------
const BRAND_CASE = {
  hp: 'HP', dell: 'Dell', lenovo: 'Lenovo', asus: 'ASUS', acer: 'Acer', apple: 'Apple', msi: 'MSI',
  samsung: 'Samsung', huawei: 'Huawei', xiaomi: 'Xiaomi', oppo: 'OPPO', realme: 'realme', tecno: 'TECNO',
  infinix: 'Infinix', nokia: 'Nokia', sony: 'Sony', jbl: 'JBL', logitech: 'Logitech', anker: 'Anker',
  microsoft: 'Microsoft', toshiba: 'Toshiba', razer: 'Razer', iphone: 'iPhone', macbook: 'MacBook',
};
const SERIES_CASE = {
  probook: 'ProBook', elitebook: 'EliteBook', zbook: 'ZBook', thinkpad: 'ThinkPad', ideapad: 'IdeaPad',
  latitude: 'Latitude', inspiron: 'Inspiron', vostro: 'Vostro', xps: 'XPS', precision: 'Precision',
  vivobook: 'VivoBook', zenbook: 'ZenBook', aspire: 'Aspire', swift: 'Swift', nitro: 'Nitro',
  macbook: 'MacBook', galaxy: 'Galaxy', pavilion: 'Pavilion', spectre: 'Spectre', envy: 'Envy',
  yoga: 'Yoga', legion: 'Legion', thinkbook: 'ThinkBook', surface: 'Surface', iphone: 'iPhone',
};
const KNOWN_WORDS = [...Object.values(SERIES_CASE), ...Object.values(BRAND_CASE)];

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 9;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[m][n];
}

/** "hp probook 440 g7" -> "HP ProBook 440 G7" (Latin words only; Arabic untouched). */
export function properCase(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => {
      const low = w.toLowerCase();
      if (SERIES_CASE[low]) return SERIES_CASE[low];
      if (BRAND_CASE[low]) return BRAND_CASE[low];
      if (/^g\d$/i.test(w)) return w.toUpperCase();          // G7
      if (/^[a-z]*\d[a-z0-9]*$/i.test(w)) return w.toUpperCase(); // 440, T480, X1
      return w;
    })
    .join(' ');
}

export function buildProductName(brandName, model) {
  const b = String(brandName || '').trim();
  const m = String(model || '').trim();
  if (!m) return b ? properCase(b) : '';
  // Don't repeat the brand when the model already starts with it.
  const joined = m.toLowerCase().startsWith(b.toLowerCase()) ? m : `${b} ${m}`;
  return properCase(joined);
}

/** Returns a warning when a Latin word is a near-miss of a known brand/series (e.g. BROPOOK). */
export function typoWarning(name) {
  const words = String(name || '').match(/[A-Za-z]{4,}/g) || [];
  for (const w of words) {
    const low = w.toLowerCase();
    if (SERIES_CASE[low] || BRAND_CASE[low]) continue;
    for (const known of KNOWN_WORDS) {
      if (known.length >= 5 && editDistance(low, known.toLowerCase()) <= 2) {
        return `هل تقصد «${known}» بدلاً من «${w}»؟`;
      }
    }
  }
  return null;
}

/** Warns when the name is (nearly) identical to an existing product's name. */
export function duplicateWarning(name, existingNames, ignoreName = '') {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '');
  const n = norm(name);
  if (n.length < 5) return null;
  const hit = (existingNames || []).find((x) => {
    if (norm(x) === norm(ignoreName)) return false;
    const o = norm(x);
    return o === n || (Math.abs(o.length - n.length) <= 2 && editDistance(o, n) <= 1);
  });
  return hit ? `يوجد منتج باسم مشابه: «${hit}». هل هذه نسخة مكررة؟` : null;
}
