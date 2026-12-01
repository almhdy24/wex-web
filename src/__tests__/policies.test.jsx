import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import PolicyArticle from '../components/policy/PolicyArticle';
import {
  POLICIES, POLICY_LIST, POLICY_META, POLICY_VALUES, LANGS, tokenKeys, resolveSegments, resolveToString,
  sentences, normalizePolicy, listOwnerTodos, formatPolicyDate, tokenValue,
} from '../content/policies';
import { readContentLang } from '../components/policy/useContentLang';

const root = resolve(__dirname, '..', '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
const evidence = json('src/content/policies/evidence.json');

/** Section ids every page must keep, in both languages (the release brief). */
const REQUIRED = {
  privacy: ['who', 'data', 'purposes', 'sharing', 'retention', 'security', 'rights', 'deletion', 'children', 'changes', 'contact'],
  terms: ['about', 'accounts', 'orders', 'prices', 'cancellation', 'products', 'liability', 'changes', 'contact'],
  returns: ['before-payment', 'at-receipt', 'after-sales', 'contact'],
  delivery: ['options', 'pickup', 'delivery', 'your-data'],
  contact: ['channels', 'entity'],
  'delete-account': ['how', 'timeline', 'deleted', 'kept', 'export', 'contact'],
};

const ctxOf = (lang, extra = {}) => ({ lang, meta: POLICY_META, values: POLICY_VALUES, shop: null, ...extra });
const allTexts = () => POLICY_LIST.flatMap((p) => sentences(p).map((s) => ({ ...s, slug: p.slug })));

describe('policy structure', () => {
  it('every required section id exists in ar and en with a non-empty heading and body', () => {
    Object.entries(REQUIRED).forEach(([slug, ids]) => {
      const p = POLICIES[slug];
      expect(p, slug).toBeTruthy();
      ids.forEach((id) => {
        const s = p.sections.find((x) => x.id === id);
        expect(s, `${slug}#${id} missing`).toBeTruthy();
        LANGS.forEach((lang) => expect(String(s.heading[lang] || '').trim(), `${slug}#${id} heading ${lang}`).not.toBe(''));
        expect(s.blocks.length, `${slug}#${id} has no blocks`).toBeGreaterThan(0);
      });
    });
  });

  it('every text exists in both languages', () => {
    allTexts().forEach((s) => expect(String(s.text || '').trim(), `${s.where} ${s.lang}`).not.toBe(''));
  });

  it('the faq has both languages for every question and answer', () => {
    POLICIES.faq.faq.forEach((c) => c.items.forEach((i) => LANGS.forEach((l) => {
      expect(i.q[l]).toBeTruthy();
      expect(i.a[l]).toBeTruthy();
    })));
  });

  it('exports the same content to public/policies and keeps the version in sync', () => {
    const index = json('public/policies/index.json');
    expect(index.version).toBe(POLICY_META.version);
    POLICY_LIST.forEach((p) => {
      const file = json(`public/policies/${p.slug}.json`);
      expect(file.version).toBe(POLICY_META.version);
      expect(file.title).toEqual(p.title);
      if (p.faq) {
        expect(file.faq.map((c) => c.id)).toEqual(p.faq.map((c) => c.id));
      } else {
        expect(file.sections.map((s) => s.id), p.slug).toEqual(p.sections.map((s) => s.id));
        file.sections.forEach((s, i) => expect(s.blocks.length, `${p.slug}#${s.id}`).toBe(p.sections[i].blocks.length));
      }
    });
  });

  it('keeps the dates in the Arabic/English display format with Latin digits', () => {
    expect(formatPolicyDate('2026-11-30', 'ar')).toBe('30 نوفمبر 2026');
    expect(formatPolicyDate('2026-11-30', 'en')).toBe('30 November 2026');
    expect(POLICY_META.updatedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('owner placeholders are never rendered as facts', () => {
  it('declares every token used in the texts', () => {
    allTexts().forEach((s) => tokenKeys(s.text).forEach((k) => {
      expect(k === 'brand' || POLICY_META.placeholders[k], `${s.where}: {{${k}}} is not declared`).toBeTruthy();
    }));
  });

  it('an unconfirmed owner value renders as a marked TODO-OWNER placeholder, in both languages', () => {
    const owner = Object.keys(POLICY_META.placeholders).filter((k) => POLICY_META.placeholders[k].kind === 'owner');
    owner.forEach((k) => {
      expect(tokenValue(k, ctxOf('ar', { values: { ...POLICY_VALUES, [k]: null } })), k).toBeNull();
    });
    allTexts().forEach((s) => {
      resolveSegments(s.text, ctxOf(s.lang, { values: {} })).forEach((seg) => {
        if (seg.t === 'token') throw new Error('unresolved token segment');
        if (seg.t === 'value') expect(['brand'], `${s.where}: ${seg.k} resolved without a value`).toContain(seg.k);
      });
    });
  });

  it('renders the marker in the page html and never the bare token', () => {
    POLICY_LIST.filter((p) => !p.faq).forEach((p) => LANGS.forEach((lang) => {
      const html = renderToStaticMarkup(<PolicyArticle policy={p} lang={lang} shop={null} />);
      expect(html, `${p.slug} ${lang}`).not.toContain('{{');
      const hasOwnerToken = sentences(p).some((s) => s.lang === lang && tokenKeys(s.text).some((k) => POLICY_META.placeholders[k]?.kind === 'owner'));
      if (hasOwnerToken) expect(html).toContain('data-todo-owner');
      expect(html).toContain('data-todo-owner="effective_date"');
    }));
  });

  it('a confirmed owner value renders as plain text and the marker disappears', () => {
    const ctx = ctxOf('ar', { values: { ...POLICY_VALUES, legal_entity: 'شركة اختبار.' } });
    const out = resolveSegments('الجهة: {{legal_entity}}.', ctx);
    expect(out.some((s) => s.t === 'todo')).toBe(false);
    expect(resolveToString('الجهة: {{legal_entity}}.', ctx)).toBe('الجهة: شركة اختبار.'); // trailing dot trimmed, no double full stop
  });

  it('live shop tokens come from the shop settings only', () => {
    const shop = { address: 'العنوان س', workingHours: 'ساعات س', lockHours: 4, phone: '', whatsapp: '' };
    expect(resolveToString('{{shop_address}}|{{working_hours}}|{{lock_hours}}', ctxOf('ar', { shop }))).toBe('العنوان س|ساعات س|4 ساعات');
    expect(resolveToString('{{shop_address}}', ctxOf('ar'))).toContain('TODO-OWNER');
  });

  it('writes no invented numbers into returns, delivery or the owner-decided lines', () => {
    ['returns', 'delivery'].forEach((slug) => sentences(POLICIES[slug]).forEach((s) => {
      expect(s.text, `${s.where} ${s.lang}`).not.toMatch(/[0-9٠-٩]+\s*(?:يوم|أيام|ساعة|ساعات|days?|hours?|weeks?|months?|%)/i);
    }));
  });

  it('lists every open owner placeholder in docs/OWNER-INPUT.md', () => {
    const doc = read('docs/OWNER-INPUT.md');
    listOwnerTodos().forEach((t) => expect(doc, `OWNER-INPUT.md must mention ${t.key}`).toContain(`\`${t.key}\``));
    // values.json holds only confirmed facts: no value without being declared
    Object.keys(POLICY_VALUES).filter((k) => !k.startsWith('_')).forEach((k) => expect(POLICY_META.placeholders[k], k).toBeTruthy());
  });
});

describe('copy rules', () => {
  // Owner decision (Round C): the returns text may say "لا إرجاع بعد الاستلام" and "يُرد المبلغ فورًا", so these two are
  // no longer banned here; tools/lint_returns.py guards what the returns text may promise.
  const FORBIDDEN = [
    /ضمان/u, /جنيه/u, /جنية/u, /فحص/u, /معاينة/u, /اختبار/u, /تجربة/u, /استبدال/u, /استرجاع/u, /معتمد/u, /وكيل/u,
    /رسمي/u, /مضمون/u, /سريع/u, /الآمن/u, /(?:24|48)\s*ساعة/u, /فاتورة/u, /أصلي/u,
  ];
  const EN_FORBIDDEN = [/\bwarrant(y|ies)\b/i, /\bguarantee/i, /\bgenuine\b/i, /\bauthentic\b/i, /\bofficial\b/i, /\binstant(ly)?\b/i, /\bsame[- ]day\b/i, /\bno questions asked\b/i];
  const glossary = JSON.parse(read('docs/copy-glossary.json')).fail;

  it('uses no forbidden claim words', () => {
    allTexts().forEach((s) => {
      const list = s.lang === 'ar' ? FORBIDDEN : EN_FORBIDDEN;
      list.forEach((re) => expect(s.text, `${s.where} ${s.lang} matches ${re}`).not.toMatch(re));
    });
  });

  it('follows the glossary (whole words only)', () => {
    allTexts().filter((s) => s.lang === 'ar').forEach((s) => {
      glossary.filter((g) => g.bad).forEach((g) => {
        const re = new RegExp(`(?<![\\u0600-\\u06FF])${g.bad}(?![\\u0600-\\u06FF])`, 'u');
        expect(s.text, `${s.where}: "${g.bad}" -> "${g.good}"`).not.toMatch(re);
      });
    });
  });

  it('has no double punctuation, exclamation marks, tatweel or Arabic-Indic digits', () => {
    allTexts().forEach((s) => {
      [s.text, resolveToString(s.text, ctxOf(s.lang, { values: {} }))].forEach((t) => {
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/[.،؛؟:]\s*[.،؛؟](?!\w)/u);
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/\.\./);
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/\s[.،؛؟]/u);
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/!/);
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/ـ|[٠-٩]/u);
        expect(t, `${s.where} ${s.lang}`).not.toMatch(/ {2}/);
      });
    });
  });
});

describe('evidence', () => {
  const repos = { web: root, api: resolve(root, '..', 'wex-api'), app: resolve(root, '..', 'wex-app') };

  it('every factual sentence cites evidence that exists', () => {
    POLICY_LIST.forEach((p) => sentences(p).forEach((s) => {
      if (/\/(title|intro)$/.test(s.where) || !/#/.test(s.where) || /^(contact|faq)\//.test(s.where) || /#q\d+$/.test(s.where)) return;
      const placeholderOnly = tokenKeys(s.text).length > 0 && s.ev.length === 0;
      if (!placeholderOnly) expect(s.ev.length, `${s.where} (${s.lang}) has no evidence`).toBeGreaterThan(0);
      s.ev.forEach((id) => expect(evidence[id], `${s.where}: unknown evidence id ${id}`).toBeTruthy());
    }));
  });

  it('every evidence needle is still found in its file (web always, api and app when the sibling repo is present)', () => {
    Object.entries(evidence).forEach(([id, e]) => {
      if (e.decision || e.pending) return;
      const base = repos[e.repo];
      if (!existsSync(base)) return;
      const f = join(base, e.file);
      expect(existsSync(f), `${id}: ${e.file} missing`).toBe(true);
      expect(readFileSync(f, 'utf8').includes(e.needle), `${id}: needle not found in ${e.file}`).toBe(true);
    });
  });

  it('has an evidence table generated for the same version', () => {
    expect(read('docs/POLICY-EVIDENCE.md')).toContain(`Policy version ${POLICY_META.version}`);
  });

  it('shows the in-app deletion sentence only while the flag is on (owner flips it after the screen is verified)', () => {
    expect(typeof POLICY_META.flags.appDeletion).toBe('boolean');
    const off = JSON.stringify(normalizePolicy(json('src/content/policies/delete-account.json'), { appDeletion: false }));
    const on = JSON.stringify(normalizePolicy(json('src/content/policies/delete-account.json'), { appDeletion: true }));
    expect(off).not.toContain('In the app');
    expect(on).toContain('In the app');
    expect(evidence.app_delete_screen.needle).toBe('class DeleteAccountScreen');
  });
});

describe('claims about third parties match the code', () => {
  it('uses no analytics, ads, tracking or payment SDK on the web', () => {
    const pkg = json('package.json');
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).join(' ');
    expect(deps).not.toMatch(/sentry|analytics|gtag|mixpanel|amplitude|hotjar|segment|clarity|posthog|stripe|paypal|fbq/i);
    const html = read('index.html');
    expect(html).not.toMatch(/googletagmanager|google-analytics|gtag\(|fbq\(|hotjar|clarity\.ms|fonts\.googleapis/i);
  });

  it('uses no analytics or crash SDK in the app (when the app repo is present)', () => {
    const f = resolve(root, '..', 'wex-app', 'pubspec.yaml');
    if (!existsSync(f)) return;
    expect(readFileSync(f, 'utf8')).not.toMatch(/firebase_analytics|firebase_crashlytics|sentry|mixpanel|amplitude|appsflyer|adjust_sdk|google_mobile_ads|facebook_/i);
  });

  it('declares only INTERNET and POST_NOTIFICATIONS in the app manifest (when present)', () => {
    const f = resolve(root, '..', 'wex-app', 'android/app/src/main/AndroidManifest.xml');
    if (!existsSync(f)) return;
    const perms = [...readFileSync(f, 'utf8').matchAll(/<uses-permission(?![^>]*tools:node="remove")[^>]*android:name="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(perms).toEqual(['android.permission.INTERNET', 'android.permission.POST_NOTIFICATIONS']);
  });

  it('names only the third parties the code uses', () => {
    const sharing = JSON.stringify(POLICIES.privacy.sections.find((s) => s.id === 'sharing'));
    ['Google', 'Firebase Cloud Messaging', 'Resend', 'HelioHost'].forEach((n) => expect(sharing).toContain(n));
    expect(sharing).not.toMatch(/Facebook|Meta Pixel|Twitter|Sentry|Stripe|Analytics|Mailgun|SendGrid/);
  });
});

describe('language selection', () => {
  it('defaults to Arabic, honours ?lang=en and the saved choice', () => {
    const store = (v) => ({ getItem: () => v });
    expect(readContentLang('', store(null))).toBe('ar');
    expect(readContentLang('lang=en', store(null))).toBe('en');
    expect(readContentLang('', store('en'))).toBe('en');
    expect(readContentLang('lang=ar', store('en'))).toBe('ar');
    expect(readContentLang('lang=fr', store(null))).toBe('ar');
  });

  it('renders the English page as left-to-right with a table of contents and anchors', () => {
    const html = renderToStaticMarkup(<PolicyArticle policy={POLICIES.privacy} lang="en" shop={null} />);
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('href="#data"');
    expect(html).toContain('id="data"');
    expect(html).toContain('On this page');
    const ar = renderToStaticMarkup(<PolicyArticle policy={POLICIES.privacy} lang="ar" shop={null} />);
    expect(ar).toContain('dir="rtl"');
  });
});
