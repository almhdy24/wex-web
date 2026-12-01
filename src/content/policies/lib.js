/**
 * Pure helpers for the policy content (no React, no JSON imports) so the web app, the build script
 * (scripts/build_policies.mjs) and the tests all use the same logic.
 *
 * Source shape (one JSON file per policy, ar + en side by side):
 *   block: { p: {ar,en}, ev? } | { list: [{ar,en,ev?}], ev? } | { contact: true } | { priceLock: true, ev? }
 *        | { gate: 'flagName', blocks: [...] }
 *   text tokens: {{key}} where key is declared in meta.json "placeholders".
 *     kind "owner": value from values.json; null means a visible TODO-OWNER placeholder, never a guessed fact.
 *     kind "live":  value from the shop settings at runtime; missing means a visible placeholder too.
 */

import { formatHoursAr } from '../../utils/arabicDuration.js';

export const LANGS = ['ar', 'en'];
export const TOKEN_RE = /\{\{([a-z_]+)\}\}/g;

const MONTHS = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

/** "2026-11-30" -> "30 نوفمبر 2026" / "30 November 2026" (Latin digits in both, per the copy guide). */
export function formatPolicyDate(iso, lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[lang === 'en' ? 'en' : 'ar'][Number(m[2]) - 1]} ${m[1]}`;
}

/** Hours phrase for the price lock (Arabic grammar from the shared helper, plain plural in English). */
export function formatHours(n, lang) {
  const h = Number(n);
  if (!Number.isFinite(h) || h <= 0) return '';
  if (lang === 'en') return h === 1 ? '1 hour' : `${h} hours`;
  return formatHoursAr(h);
}

export function tokenKeys(text) {
  return [...String(text || '').matchAll(TOKEN_RE)].map((m) => m[1]);
}

/** Splits a text into [{t:'text', v}] and [{t:'token', k}] segments. */
export function splitTokens(text) {
  const out = [];
  let last = 0;
  String(text || '').replace(TOKEN_RE, (m, k, idx) => {
    if (idx > last) out.push({ t: 'text', v: text.slice(last, idx) });
    out.push({ t: 'token', k });
    last = idx + m.length;
    return m;
  });
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

/**
 * Value of one token or null when it is not known.
 * ctx: { lang, meta, values, shop? } where shop = normalized shop settings (live tokens).
 */
export function tokenValue(key, ctx) {
  const { lang, meta, values = {}, shop } = ctx;
  if (key === 'brand') return meta.brand[lang];
  const decl = meta.placeholders[key];
  if (!decl) return null;
  if (decl.kind === 'owner') {
    if (key === 'effective_date') return values.effective_date ? formatPolicyDate(values.effective_date, lang) : (meta.effectiveDate ? formatPolicyDate(meta.effectiveDate, lang) : null);
    const raw = values[key];
    const v = raw !== null && typeof raw === 'object' ? raw[lang] : raw;
    // trailing punctuation is trimmed so a value never doubles the sentence's own full stop
    return v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim().replace(/[.،؛,;]+$/u, '');
  }
  if (!shop) return null;
  const map = { shop_address: shop.address, shop_phone: shop.phone, shop_whatsapp: shop.whatsapp, working_hours: shop.workingHours };
  if (key === 'lock_hours') return shop.lockHours ? formatHours(shop.lockHours, lang) || null : null;
  const v = map[key];
  return v && String(v).trim() ? String(v).trim() : null;
}

/** Segments with every token resolved: text | value | todo (a placeholder that must be rendered as such). */
export function resolveSegments(text, ctx) {
  return splitTokens(text).map((s) => {
    if (s.t === 'text') return s;
    const v = tokenValue(s.k, ctx);
    if (v !== null) return { t: 'value', k: s.k, v };
    const decl = ctx.meta.placeholders[s.k];
    return { t: 'todo', k: s.k, label: decl ? decl.label[ctx.lang] : s.k };
  });
}

/** Plain-string version (FAQ search, document title). Unknown tokens become "[TODO-OWNER: label]". */
export function resolveToString(text, ctx) {
  return resolveSegments(text, ctx).map((s) => (s.t === 'text' ? s.v : s.t === 'value' ? s.v : `[TODO-OWNER: ${s.label}]`)).join('');
}

const PRICE_LOCK = {
  ar: 'بعد تأكيد الطلب يُثبَّت السعر لمدة {{lock_hours}} لتحويل المبلغ ورفع إشعار التحويل.',
  en: 'After you confirm the order the price is locked for {{lock_hours}} so you can transfer the amount and upload the receipt.',
};

/** Raw block list -> flat typed blocks, gated blocks resolved against the flags. */
export function normalizeBlocks(blocks, flags = {}) {
  const out = [];
  for (const b of blocks || []) {
    if (b.gate) {
      if (flags[b.gate]) out.push(...normalizeBlocks(b.blocks, flags));
    } else if (b.p) {
      out.push({ type: 'p', text: b.p, ev: b.ev || [] });
    } else if (b.list) {
      out.push({ type: 'list', items: b.list.map((i) => ({ ar: i.ar, en: i.en })), ev: b.list.map((i) => i.ev || []) });
    } else if (b.priceLock) {
      out.push({ type: 'p', text: PRICE_LOCK, ev: b.ev || [] });
    } else if (b.contact) {
      out.push({ type: 'contact', ev: [] });
    }
  }
  return out;
}

export function normalizePolicy(raw, flags = {}) {
  const base = { slug: raw.slug, path: raw.path, title: raw.title, intro: raw.intro };
  if (raw.faq) {
    return {
      ...base,
      sections: [],
      faq: raw.faq.map((c) => ({ id: c.id, title: c.title, items: c.items.map((i) => ({ q: i.q, a: i.a, ev: i.ev || [], requires: i.requires || [] })) })),
    };
  }
  return { ...base, sections: raw.sections.map((s) => ({ id: s.id, heading: s.heading, blocks: normalizeBlocks(s.blocks, flags) })) };
}

/** Every text (both languages) of a normalized policy with its evidence ids: [{where, lang, text, ev}] */
export function sentences(policy) {
  const out = [];
  const push = (where, text, ev) => LANGS.forEach((lang) => out.push({ where, lang, text: text[lang], ev }));
  push(`${policy.slug}/title`, policy.title, []);
  push(`${policy.slug}/intro`, policy.intro, []);
  policy.sections.forEach((s) => {
    push(`${policy.slug}/${s.id}`, s.heading, []);
    s.blocks.forEach((b, i) => {
      if (b.type === 'p') push(`${policy.slug}/${s.id}#${i + 1}`, b.text, b.ev);
      if (b.type === 'list') b.items.forEach((it, j) => push(`${policy.slug}/${s.id}#${i + 1}.${j + 1}`, it, b.ev[j] || []));
    });
  });
  (policy.faq || []).forEach((c) => {
    push(`${policy.slug}/${c.id}`, c.title, []);
    c.items.forEach((it, j) => {
      push(`${policy.slug}/${c.id}#q${j + 1}`, it.q, []);
      push(`${policy.slug}/${c.id}#a${j + 1}`, it.a, it.ev);
    });
  });
  return out;
}

/** Owner placeholders still unresolved in the policies: [{key, label, slugs}] (feeds the release gate). */
export function ownerTodos(policies, meta, values) {
  const found = new Map();
  for (const p of policies) {
    for (const s of sentences(p)) {
      for (const k of tokenKeys(s.text)) {
        const decl = meta.placeholders[k];
        if (!decl || decl.kind !== 'owner') continue;
        if (tokenValue(k, { lang: s.lang, meta, values }) !== null) continue;
        if (!found.has(k)) found.set(k, { key: k, label: decl.label, slugs: new Set() });
        found.get(k).slugs.add(p.slug);
      }
    }
  }
  return [...found.values()].map((f) => ({ ...f, slugs: [...f.slugs].sort() }));
}
