/**
 * @vitest-environment jsdom
 *
 * Store pages come ONLY from the API (admin pages editor). Fake API with msw: format rendering, tokens left alone,
 * the delete-account form block, the generic 404 state, the offline copy, ETag revalidation, the English toggle.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import StorePage from '../pages/store/StorePage';
import FaqPage from '../pages/store/FaqPage';
import StoreFooter from '../components/store/StoreFooter';
import { resetStorePageList } from '../hooks/useStorePageList';
import { parseBody, groupFaq, splitLinks, fillTokens } from '../utils/storePage';
import { readContentLang } from '../components/policy/useContentLang';

const BODY_AR = [
  '## الجمع',
  'نجمع بريدك على {{contact_email}} فقط.',
  'سطر ثانٍ في الفقرة نفسها.',
  '',
  '## الاستخدام',
  '- أول بند',
  '- ثاني بند',
  '',
  '### سؤال فرعي',
  'نص بعد العنوان الفرعي.',
  '',
  '## الأخير',
  'راسلنا على help@example.com أو https://example.com/x.',
].join('\n');

const page = (over = {}) => ({
  success: true,
  data: {
    slug: 'privacy', title: 'سياسة الخصوصية', body: BODY_AR, effective_date: '2026-11-30',
    updated_at: '2026-12-01T10:00:00Z', etag: 'W/"abc"', lang: 'ar', ...over,
  },
});
const notFound = () => HttpResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'x' } }, { status: 404 });

const requests = [];
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());
beforeEach(() => {
  localStorage.clear();
  requests.length = 0;
  resetStorePageList();
  window.scrollTo = window.scrollTo || (() => {});
});

const authValue = { isAuthenticated: false, user: null };
function mount(path, element = <StorePage slug="privacy" />) {
  return render(
    <AuthContext.Provider value={authValue}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path="*" element={element} /></Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  );
}
const use = (handler) => server.use(http.get('*/api/v1/pages/:slug', (ctx) => {
  requests.push({ url: new URL(ctx.request.url), ifNoneMatch: ctx.request.headers.get('if-none-match') });
  return handler(ctx);
}));

describe('parseBody (PAGES-FORMAT)', () => {
  it('reads headings, sub-headings, lists, paragraphs and line breaks', () => {
    const blocks = parseBody(BODY_AR);
    expect(blocks.map((b) => b.type)).toEqual(['h2', 'p', 'h2', 'ul', 'h3', 'p', 'h2', 'p']);
    expect(blocks[1]).toEqual({ type: 'p', lines: ['نجمع بريدك على {{contact_email}} فقط.', 'سطر ثانٍ في الفقرة نفسها.'] });
    expect(blocks[3]).toEqual({ type: 'ul', items: ['أول بند', 'ثاني بند'] });
    expect(blocks[0]).toMatchObject({ id: 'section-1', text: 'الجمع' });
  });
  it('leaves tokens as written and finds the form block only on its own line', () => {
    expect(parseBody('نص {{x_y}} هنا').at(0)).toEqual({ type: 'p', lines: ['نص {{x_y}} هنا'] });
    expect(parseBody('قبل\n\n{{delete_account_form}}\n\nبعد').map((b) => b.type)).toEqual(['p', 'form', 'p']);
    expect(parseBody('جملة {{delete_account_form}} داخل نص').map((b) => b.type)).toEqual(['p']);
  });
  it('links only https, mailto, tel and bare emails', () => {
    const parts = splitLinks('راسلنا help@example.com أو https://example.com/x. وhttp://bad.test و javascript:alert(1)');
    const links = parts.filter((p) => p.kind === 'link').map((p) => p.href);
    expect(links).toEqual(['mailto:help@example.com', 'https://example.com/x']);
  });
  it('groups FAQ questions and answers', () => {
    const groups = groupFaq(parseBody('## الطلب\n### كيف أطلب؟\nمن السلة.\n\n### كيف أدفع؟\nبالتحويل.'));
    expect(groups[0].items.map((i) => i.q)).toEqual(['كيف أطلب؟', 'كيف أدفع؟']);
    expect(groupFaq(parseBody('## عنوان\nنص'))).toBeNull();
  });
  it('fillTokens (admin preview) keeps the form token and unknown tokens', () => {
    expect(fillTokens('{{a}} {{b}} {{delete_account_form}}', { a: 'قيمة', delete_account_form: 'x' })).toBe('قيمة {{b}} {{delete_account_form}}');
  });
  it('reads the language from the URL, then storage, then Arabic', () => {
    expect(readContentLang('?lang=en', null)).toBe('en');
    expect(readContentLang('', { getItem: () => 'en' })).toBe('en');
    expect(readContentLang('', null)).toBe('ar');
  });
});

describe('StorePage renders from the API only', () => {
  it('shows headings with anchors, lists, paragraphs, line breaks and dates; tokens stay as written', async () => {
    use(() => HttpResponse.json(page()));
    const { container } = mount('/privacy');
    const h = await screen.findAllByRole('heading', { level: 2, name: /الجمع|الاستخدام|الأخير/ });
    expect(h).toHaveLength(3);
    expect(container.querySelector('h2#section-1 a[href="#section-1"]')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'سؤال فرعي' })).toBeTruthy();
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    const para = screen.getByText(/نجمع بريدك على/);
    expect(para.textContent).toContain('{{contact_email}}');
    expect(para.querySelector('br')).toBeTruthy();
    expect(screen.getByText('help@example.com').closest('a').getAttribute('href')).toBe('mailto:help@example.com');
    expect(container.querySelector('time[datetime="2026-12-01T10:00:00Z"]')).toBeTruthy();
    expect(screen.getByText(/تاريخ السريان/)).toBeTruthy();
    expect(container.querySelector('nav[aria-label="محتويات الصفحة"] a[href="#section-4"]')).toBeTruthy();
    expect(requests[0].url.pathname).toBe('/api/v1/pages/privacy');
    expect(requests[0].url.searchParams.get('lang')).toBe('ar');
  });

  it('replaces {{delete_account_form}} with the real deletion form', async () => {
    use(() => HttpResponse.json(page({ slug: 'delete-account', title: 'حذف الحساب', body: '## كيف\nاتبع الخطوات.\n\n{{delete_account_form}}' })));
    mount('/delete-account', <StorePage slug="delete-account" />);
    expect(await screen.findByLabelText('البريد الإلكتروني')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'إرسال الرمز' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('{{delete_account_form}}');
  });

  it('404 shows ONE generic state and no page text', async () => {
    use(() => notFound());
    const { container } = mount('/terms', <StorePage slug="terms" />);
    expect(await screen.findByText('الصفحة غير متاحة حاليًا')).toBeTruthy();
    expect(container.querySelector('article')).toBeNull();
    expect(container.querySelector('main').querySelectorAll('p')).toHaveLength(0);
  });

  it('a network failure with no saved copy is an error state with a retry', async () => {
    use(() => HttpResponse.error());
    mount('/terms', <StorePage slug="terms" />);
    const retry = await screen.findByRole('button', { name: /إعادة المحاولة/ });
    use(() => HttpResponse.json(page({ title: 'الشروط' })));
    fireEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'الشروط' })).toBeTruthy();
  });

  it('offline: shows the last good response from localStorage with the saved-copy note', async () => {
    use(() => HttpResponse.json(page()));
    const first = mount('/privacy');
    await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' });
    expect(screen.queryByText('نسخة محفوظة')).toBeNull();
    first.unmount();
    use(() => HttpResponse.error());
    mount('/privacy');
    expect(await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeTruthy();
    expect(screen.getByText('نسخة محفوظة')).toBeTruthy();
  });

  it('sends If-None-Match from the saved etag and reuses the saved page on 304', async () => {
    use(() => HttpResponse.json(page()));
    const first = mount('/privacy');
    await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' });
    first.unmount();
    requests.length = 0;
    use(() => new HttpResponse(null, { status: 304 }));
    mount('/privacy');
    expect(await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeTruthy();
    expect(requests[0].ifNoneMatch).toBe('W/"abc"');
    expect(screen.queryByText('نسخة محفوظة')).toBeNull();
  });

  it('a 404 forgets the saved copy', async () => {
    use(() => HttpResponse.json(page()));
    const first = mount('/privacy');
    await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' });
    first.unmount();
    use(() => notFound());
    mount('/privacy');
    expect(await screen.findByText('الصفحة غير متاحة حاليًا')).toBeTruthy();
    expect(localStorage.getItem('wex_page_cache_v1:privacy:ar')).toBeNull();
  });

  it('English toggle is visible only when the API served English', async () => {
    use(({ request }) => {
      const lang = new URL(request.url).searchParams.get('lang');
      return HttpResponse.json(lang === 'en' ? page({ lang: 'en', title: 'Privacy', body: '## Data\nWe collect little.' }) : page());
    });
    mount('/privacy');
    const toggle = await screen.findByRole('group', { name: 'اللغة' });
    expect(toggle).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeTruthy();
    expect(document.querySelector('article').closest('[dir]').getAttribute('dir')).toBe('ltr');
  });

  it('no toggle when the API only has Arabic (it answers lang=ar to ?lang=en)', async () => {
    use(() => HttpResponse.json(page()));
    mount('/privacy?lang=en');
    await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' });
    expect(screen.queryByRole('group', { name: /اللغة|Language/ })).toBeNull();
  });
});

describe('FAQ page and footer use the same source', () => {
  it('renders ### questions as expandable items', async () => {
    use(() => HttpResponse.json(page({ slug: 'faq', title: 'الأسئلة الشائعة', body: '## الطلب\n### كيف أطلب؟\nمن السلة.\n\n### كيف أدفع؟\nبالتحويل.' })));
    mount('/faq', <FaqPage />);
    const q = await screen.findByRole('button', { name: 'كيف أطلب؟' });
    expect(q.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('من السلة.')).toBeNull();
    fireEvent.click(q);
    expect(q.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('من السلة.')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'أدفع' } });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'كيف أطلب؟' })).toBeNull());
  });

  it('FAQ 404 shows the generic state', async () => {
    use(() => notFound());
    mount('/faq', <FaqPage />);
    expect(await screen.findByText('الصفحة غير متاحة حاليًا')).toBeTruthy();
  });

  it('footer links follow GET /pages/overrides (stored titles; missing pages are hidden)', async () => {
    server.use(http.get('*/api/v1/pages/overrides', () => HttpResponse.json({ success: true, data: [{ slug: 'privacy', title: 'خصوصيتك', updated_at: '2026-12-01T00:00:00Z' }] })));
    render(<MemoryRouter><StoreFooter shopInfo={null} /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: 'خصوصيتك' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'شروط الاستخدام' })).toBeNull());
  });
});

describe('no built-in policy text', () => {
  const root = resolve(__dirname, '..', '..');
  it('the content/policies folder, public/policies exports and the build script are gone', () => {
    expect(existsSync(join(root, 'src/content/policies'))).toBe(false);
    expect(existsSync(join(root, 'public/policies'))).toBe(false);
    expect(existsSync(join(root, 'scripts/build_policies.mjs'))).toBe(false);
    expect(existsSync(join(root, 'docs/POLICY-EVIDENCE.md'))).toBe(false);
  });
  it('no source file imports a policy content module', () => {
    const walk = (dir) => readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
    const bad = walk(join(root, 'src')).filter((f) => /\.(jsx?|mjs)$/.test(f) && !f.includes('__tests__'))
      .filter((f) => /content\/policies|POLICY_META|normalizePolicy/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
