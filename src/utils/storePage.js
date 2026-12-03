/**
 * Pure helpers for the store pages stored in the API (privacy, terms, returns, delivery, contact, faq,
 * delete-account, about). The text format is defined by wex-api docs/PAGES-FORMAT.md:
 *   '## ' heading, '### ' sub-heading, '- ' list item, blank line = new paragraph, single newline = line break.
 * Tokens are resolved by the server; only the block token {{delete_account_form}} is left for the client.
 */

export const FORM_TOKEN = '{{delete_account_form}}';
export const PAGE_BODY_MAX = 60000;
export const PAGE_TITLE_MAX = 120;

/** The eight public slugs the static .htaccess serves; the SPA keeps client-side routes for them. */
export const STORE_PAGE_SLUGS = ['privacy', 'terms', 'returns', 'delivery', 'contact', 'faq', 'delete-account', 'about'];
export const PROTECTED_SLUGS = ['privacy', 'terms', 'delete-account'];

/**
 * @typedef {{type: 'h2'|'h3', text: string, id: string}
 *   | {type: 'ul', items: string[]}
 *   | {type: 'p', lines: string[]}
 *   | {type: 'form'}} PageBlock
 */

/**
 * Body text to blocks. Headings get stable ids (section-1, section-2, ...) so Arabic headings can be anchored.
 * @param {string} body
 * @returns {PageBlock[]}
 */
export function parseBody(body) {
  const lines = String(body ?? '').replace(/\r\n?/g, '\n').split('\n');
  /** @type {PageBlock[]} */
  const blocks = [];
  /** @type {string[]} */
  let para = [];
  /** @type {string[]} */
  let list = [];
  let n = 0;
  const flush = () => {
    if (para.length) blocks.push({ type: 'p', lines: para });
    if (list.length) blocks.push({ type: 'ul', items: list });
    para = [];
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line === FORM_TOKEN) { flush(); blocks.push({ type: 'form' }); continue; }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flush();
      n += 1;
      blocks.push({ type: h[1].length === 2 ? 'h2' : 'h3', text: h[2].trim(), id: `section-${n}` });
      continue;
    }
    const li = /^-\s+(.+)$/.exec(line);
    if (li) {
      if (para.length) { blocks.push({ type: 'p', lines: para }); para = []; }
      list.push(li[1].trim());
      continue;
    }
    if (list.length) { blocks.push({ type: 'ul', items: list }); list = []; }
    para.push(line);
  }
  flush();
  return blocks;
}

/** The '## ' headings, for the table of contents. */
export function tocOf(blocks) {
  return blocks.filter((b) => b.type === 'h2').map((b) => ({ id: b.id, text: b.text }));
}

/**
 * FAQ view: '### ' lines are the questions, the blocks after one are its answer; '## ' lines start a category.
 * Returns null when the body has no question, so the caller renders the plain article instead.
 * @param {PageBlock[]} blocks
 */
export function groupFaq(blocks) {
  if (!blocks.some((b) => b.type === 'h3')) return null;
  /** @type {{id: string, title: string, intro: PageBlock[], items: {id: string, q: string, answer: PageBlock[]}[]}[]} */
  const cats = [];
  let cat = null;
  let item = null;
  for (const b of blocks) {
    if (b.type === 'h2') {
      cat = { id: b.id, title: b.text, intro: [], items: [] };
      cats.push(cat);
      item = null;
    } else if (b.type === 'h3') {
      if (!cat) { cat = { id: 'section-0', title: '', intro: [], items: [] }; cats.push(cat); }
      item = { id: b.id, q: b.text, answer: [] };
      cat.items.push(item);
    } else if (item) {
      item.answer.push(b);
    } else if (cat) {
      cat.intro.push(b);
    } else {
      cat = { id: 'section-0', title: '', intro: [b], items: [] };
      cats.push(cat);
    }
  }
  return cats;
}

/** Plain text of an FAQ answer, used by the search box. */
export function blocksText(blocks) {
  return blocks.map((b) => {
    if (b.type === 'p') return b.lines.join(' ');
    if (b.type === 'ul') return b.items.join(' ');
    if (b.type === 'h2' || b.type === 'h3') return b.text;
    return '';
  }).join(' ');
}

const LINK_RE = /(https:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+0-9][0-9\-\s]*[0-9]|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/**
 * Splits a text line into text and safe link parts (https, mailto, tel and bare emails; nothing else is linked).
 * @returns {({kind: 'text', text: string} | {kind: 'link', text: string, href: string})[]}
 */
export function splitLinks(text) {
  const s = String(text ?? '');
  const out = [];
  let last = 0;
  for (const m of s.matchAll(LINK_RE)) {
    let raw = m[0];
    const idx = m.index ?? 0;
    // trailing sentence punctuation is not part of the link
    const trail = /[.,;:!?)،؛؟]+$/.exec(raw);
    if (trail && !raw.startsWith('tel:')) raw = raw.slice(0, raw.length - trail[0].length);
    if (idx > last) out.push({ kind: 'text', text: s.slice(last, idx) });
    const href = raw.includes('@') && !raw.startsWith('mailto:') ? `mailto:${raw}` : raw.replace(/\s+/g, '');
    out.push({ kind: 'link', text: raw, href });
    last = idx + raw.length;
  }
  if (last < s.length) out.push({ kind: 'text', text: s.slice(last) });
  return out;
}

const PAGE_CACHE_PREFIX = 'wex_page_cache_v1';
const cacheKey = (slug, lang) => `${PAGE_CACHE_PREFIX}:${slug}:${lang}`;

/** Last good response of a page from localStorage, or null (storage blocked or corrupt). */
export function readPageCache(slug, lang) {
  try {
    const raw = localStorage.getItem(cacheKey(slug, lang));
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v.body === 'string' && typeof v.title === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** When the saved copy was stored (ms), or null for an entry without the stamp. Client side field, not part of the API page. */
export function savedAt(entry) {
  const at = entry?.cached_at;
  return typeof at === 'number' ? at : null;
}

export function writePageCache(slug, lang, data) {
  try { localStorage.setItem(cacheKey(slug, lang), JSON.stringify({ ...data, cached_at: Date.now() })); } catch { /* storage full or blocked */ }
}

export function clearPageCache(slug, lang) {
  try { localStorage.removeItem(cacheKey(slug, lang)); } catch { /* storage blocked */ }
}

/**
 * Replaces {{token}} with sample values (admin preview only). The block token and unknown tokens stay as written.
 * @param {string} text
 * @param {Record<string, string>} values
 */
export function fillTokens(text, values) {
  return String(text ?? '').replace(/\{\{([a-z_]+)\}\}/g, (m, k) => (k !== 'delete_account_form' && Object.prototype.hasOwnProperty.call(values, k) && values[k] ? values[k] : m));
}

/** Links to the store pages (footer, account page, "other pages" row): label in both languages. */
export const STORE_PAGE_LINKS = [
  { to: '/privacy', slug: 'privacy', label: 'الخصوصية', labelEn: 'Privacy' },
  { to: '/terms', slug: 'terms', label: 'الشروط', labelEn: 'Terms' },
  { to: '/returns', slug: 'returns', label: 'المرتجعات', labelEn: 'Returns' },
  { to: '/delivery', slug: 'delivery', label: 'الاستلام والتوصيل', labelEn: 'Pickup and delivery' },
  { to: '/faq', slug: 'faq', label: 'الأسئلة الشائعة', labelEn: 'FAQ' },
  { to: '/contact', slug: 'contact', label: 'اتصل بالمحل', labelEn: 'Contact' },
  { to: '/delete-account', slug: 'delete-account', label: 'حذف الحساب', labelEn: 'Delete account' },
];
