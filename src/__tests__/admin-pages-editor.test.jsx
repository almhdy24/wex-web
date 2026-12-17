/**
 * @vitest-environment jsdom
 *
 * Admin pages editor (/admin/pages): list of all pages, protected rules, token picker, validation from the API,
 * live preview, leave confirmation, revisions drawer. Fake API with msw.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import AdminPagesPage from '../pages/admin/AdminPagesPage';
import { insertAtCursor, buildPayload, validateForm, canSave, formFromPage, previewValues, listWithMissing, PAGE_TOKENS } from '../pages/admin/pagesEditor/pagesLogic';

const LONG = 'نص طويل '.repeat(60);
const mk = (id, slug, title, over = {}) => ({
  id, slug, title, body: `## ${title}\n${LONG}\n\nراسلنا على {{contact_email}}.`, title_en: null, body_en: null,
  effective_date: '2026-11-30', is_active: true, updated_at: '2026-12-01T10:00:00Z', created_at: '2026-11-01T10:00:00Z', ...over,
});
const PAGES = [
  mk(1, 'privacy', 'سياسة الخصوصية'),
  mk(2, 'terms', 'شروط الاستخدام'),
  mk(3, 'returns', 'المرتجعات', { is_active: false, effective_date: null }),
  mk(4, 'delivery', 'الاستلام والتوصيل'),
  mk(5, 'contact', 'اتصل بالمحل'),
  mk(6, 'faq', 'الأسئلة الشائعة'),
  mk(7, 'delete-account', 'حذف الحساب', { body: `${LONG}\n\n{{delete_account_form}}` }),
  mk(8, 'about', 'عن المحل'),
  mk(9, 'offers-info', 'صفحة إضافية'),
];
const VALUES = { contact_email: 'info@wex.test', grace_days: '14', legal_entity: { ar: 'ويكس', en: 'Wex' }, governing_law: '' };
const REVS = Array.from({ length: 12 }, (_, i) => ({
  id: 100 + i, page_id: 1, title: `عنوان قديم ${i + 1}`, body: `## قديم ${i + 1}\nنص نسخة ${i + 1}.`, title_en: null, body_en: null,
  effective_date: null, user_id: 1, created_at: `2026-11-${String(10 + i).padStart(2, '0')}T08:00:00Z`, body_length: 500 + i,
}));

const calls = [];
let patchHandler;
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());

beforeEach(() => {
  calls.length = 0;
  patchHandler = async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ success: true, data: { ...PAGES[0], ...body, updated_at: '2026-12-02T10:00:00Z' } });
  };
  server.use(
    http.get('*/api/v1/admin/pages', () => HttpResponse.json({ success: true, data: PAGES })),
    http.get('*/api/v1/admin/pages/:id', ({ params }) => HttpResponse.json({ success: true, data: PAGES.find((p) => String(p.id) === params.id) })),
    http.get('*/api/v1/policies/values', () => HttpResponse.json({ success: true, data: VALUES })),
    http.patch('*/api/v1/admin/pages/:id', async (ctx) => { calls.push({ m: 'PATCH', id: ctx.params.id, body: await ctx.request.clone().json() }); return patchHandler(ctx); }),
    http.delete('*/api/v1/admin/pages/:id', ({ params }) => { calls.push({ m: 'DELETE', id: params.id }); return HttpResponse.json({ success: true, data: null }); }),
    http.get('*/api/v1/admin/pages/:id/revisions', () => HttpResponse.json({ success: true, data: { items: REVS } })),
    http.post('*/api/v1/admin/pages/:id/restore/:rev', ({ params }) => { calls.push({ m: 'RESTORE', id: params.id, rev: params.rev }); return HttpResponse.json({ success: true, data: { ...PAGES[0], title: 'عنوان مستعاد', updated_at: '2026-12-03T10:00:00Z' } }); }),
  );
});

function mount(role = 'admin') {
  return render(
    <AuthContext.Provider value={{ user: { id: 1, role }, isAuthenticated: true }}>
      <ToastProvider>
        <MemoryRouter><AdminPagesPage /></MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  );
}
const card = (slug) => document.querySelector(`[data-slug="${slug}"]`);
async function openEditor(slug, title, role) {
  mount(role);
  await screen.findByText('سياسة الخصوصية');
  fireEvent.click(within(card(slug)).getByRole('button', { name: new RegExp(`(تعديل|عرض) ${title}`) }));
  await screen.findByLabelText('نص الصفحة');
}

describe('pagesLogic', () => {
  it('inserts a token at the selection and returns the caret after it', () => {
    expect(insertAtCursor('أب جد', 2, 2, '{{x}}')).toEqual({ value: 'أب{{x}} جد', caret: 7 });
    expect(insertAtCursor('abc', 1, 3, '{{x}}')).toEqual({ value: 'a{{x}}', caret: 6 });
    expect(insertAtCursor('abc', null, null, '{{x}}').value).toBe('abc{{x}}');
  });
  it('describes every allowed token (13 owner values, shop facts, block token)', () => {
    expect(PAGE_TOKENS.map((t) => t.key)).toEqual(expect.arrayContaining(['legal_entity', 'suspension_terms', 'shop_address', 'brand', 'lock_hours', 'delete_account_form']));
    expect(PAGE_TOKENS.every((t) => t.label.length > 3)).toBe(true);
    expect(PAGE_TOKENS.filter((t) => t.group === 'owner')).toHaveLength(13);
  });
  it('sends only changed fields on update and null for cleared optional fields', () => {
    const orig = formFromPage(PAGES[0]);
    expect(buildPayload({ ...orig, title: 'جديد', effective_date: '' }, orig, false)).toEqual({ title: 'جديد', effective_date: null });
  });
  it('protects privacy/terms/delete-account from an empty text and blocks over-long text', () => {
    const f = { ...formFromPage(PAGES[0]), body: '   ' };
    expect(validateForm(f, { isNew: false, protectedPage: true }).body).toBeTruthy();
    expect(canSave(f, formFromPage(PAGES[0]), { isNew: false, protectedPage: true })).toBe(false);
    expect(validateForm({ ...f, body: 'x'.repeat(60001) }, { isNew: false, protectedPage: false }).body).toBeTruthy();
  });
  it('preview values: owner values by language, empty is a dash', () => {
    expect(previewValues(VALUES, 'en').legal_entity).toBe('Wex');
    expect(previewValues(VALUES, 'ar').governing_law).toBe('—');
  });
  it('the list adds the standard pages that do not exist yet', () => {
    const list = listWithMissing(PAGES.slice(0, 2));
    expect(list.filter((p) => p.missing).map((p) => p.slug)).toEqual(['returns', 'delivery', 'contact', 'faq', 'delete-account', 'about']);
  });
});

describe('admin pages list', () => {
  it('lists all pages with status, protected badge, last updated and effective date', async () => {
    mount();
    await screen.findByText('سياسة الخصوصية');
    expect(document.querySelectorAll('[data-slug]')).toHaveLength(9);
    expect(within(card('returns')).getByText('معطّلة')).toBeTruthy();
    expect(within(card('privacy')).getByText('فعّالة')).toBeTruthy();
    ['privacy', 'terms', 'delete-account'].forEach((s) => expect(within(card(s)).getByText('محمية')).toBeTruthy());
    ['returns', 'delivery', 'contact', 'faq', 'about', 'offers-info'].forEach((s) => expect(within(card(s)).queryByText('محمية')).toBeNull());
    expect(card('privacy').querySelectorAll('time')).toHaveLength(2);
    expect(card('returns').querySelectorAll('time')).toHaveLength(1);
  });

  it('shows the legal responsibility banner', async () => {
    mount();
    expect(await screen.findByText('هذه الصفحات مسؤوليتك القانونية. صفحات الخصوصية والشروط وحذف الحساب مطلوبة في Google Play ويجب أن تبقى فعّالة وكاملة.')).toBeTruthy();
  });

  it('a standard page missing from the API shows a create action', async () => {
    server.use(http.get('*/api/v1/admin/pages', () => HttpResponse.json({ success: true, data: PAGES.filter((p) => p.slug !== 'about') })));
    mount();
    await screen.findByText('سياسة الخصوصية');
    expect(within(card('about')).getByText('غير منشأة')).toBeTruthy();
    fireEvent.click(within(card('about')).getByRole('button', { name: 'إنشاء الصفحة' }));
    expect((await screen.findByLabelText('معرّف الرابط')).value).toBe('about');
  });

  it('a list error shows a retry', async () => {
    server.use(http.get('*/api/v1/admin/pages', () => HttpResponse.json({ success: false, error: { message: 'تعذر' } }, { status: 500 })));
    mount();
    expect(await screen.findByRole('button', { name: /إعادة المحاولة/ })).toBeTruthy();
  });
});

describe('page editor', () => {
  it('save is disabled until something changes; counter and 12 rows; PATCH sends only the change', async () => {
    await openEditor('privacy', 'سياسة الخصوصية');
    const area = screen.getByLabelText('نص الصفحة');
    expect(area.rows).toBeGreaterThanOrEqual(12);
    expect(screen.getByText(`${PAGES[0].body.length}/60000`)).toBeTruthy();
    const save = screen.getByRole('button', { name: 'حفظ التغييرات' });
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('عنوان الصفحة'), { target: { value: 'خصوصيتك' } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(calls.find((c) => c.m === 'PATCH')).toBeTruthy());
    expect(calls.find((c) => c.m === 'PATCH').body).toEqual({ title: 'خصوصيتك' });
  });

  it('inserts a token at the cursor from the picker, with a description for each token', async () => {
    await openEditor('about', 'عن المحل');
    const area = screen.getByLabelText('نص الصفحة');
    fireEvent.change(area, { target: { value: 'قبل بعد' } });
    area.setSelectionRange(4, 4);
    fireEvent.select(area);
    fireEvent.click(screen.getByRole('button', { name: /إدراج رمز/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getAllByRole('button').filter((b) => b.textContent.includes('{{'))).toHaveLength(PAGE_TOKENS.length);
    expect(within(sheet).getByText('بريد التواصل')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: /\{\{contact_email\}\}/ }));
    await waitFor(() => expect(screen.getByLabelText('نص الصفحة').value).toBe('قبل {{contact_email}}بعد'));
  });

  it('protected page: switch disabled, no delete, save blocked when emptied', async () => {
    await openEditor('privacy', 'سياسة الخصوصية');
    expect(screen.getByRole('switch').disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /^حذف/ })).toBeNull();
    fireEvent.change(screen.getByLabelText('نص الصفحة'), { target: { value: '' } });
    // typing shows nothing; the tap on Save answers with the message and sends nothing
    expect(screen.queryByText('هذه الصفحة مطلوبة ولا يمكن أن يكون نصها فارغًا')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));
    expect(await screen.findByText('هذه الصفحة مطلوبة ولا يمكن أن يكون نصها فارغًا')).toBeTruthy();
    expect(calls.find((c) => c.m === 'PATCH' || c.m === 'PUT')).toBeUndefined();
  });

  it('unprotected page: delete asks for confirmation naming the page, then deletes', async () => {
    await openEditor('offers-info', 'صفحة إضافية');
    expect(screen.getByRole('switch').disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^حذف$/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'حذف الصفحة' });
    expect(within(dialog).getByText(/«صفحة إضافية»/)).toBeTruthy();
    expect(calls.find((c) => c.m === 'DELETE')).toBeUndefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف الصفحة' }));
    await waitFor(() => expect(calls.find((c) => c.m === 'DELETE')).toMatchObject({ id: '9' }));
  });

  it('shows the API validation inline (unknown token and contradiction messages)', async () => {
    patchHandler = () => HttpResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'x', fields: { body: ['رموز غير معروفة: {{nope}}'], effective_date: ['تاريخ غير صحيح'] } } }, { status: 422 });
    await openEditor('about', 'عن المحل');
    fireEvent.change(screen.getByLabelText('نص الصفحة'), { target: { value: 'نص فيه {{nope}}' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));
    expect(await screen.findByText('رموز غير معروفة: {{nope}}')).toBeTruthy();
    expect(screen.getByText('تاريخ غير صحيح')).toBeTruthy();
  });

  it('shows a page-level refusal (field page) as an alert', async () => {
    patchHandler = () => HttpResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'x', fields: { page: ['صفحة الخصوصية مطلوبة ويجب أن تبقى فعّالة'] } } }, { status: 422 });
    await openEditor('privacy', 'سياسة الخصوصية');
    fireEvent.change(screen.getByLabelText('عنوان الصفحة'), { target: { value: 'ج' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));
    expect((await screen.findByRole('alert')).textContent).toContain('صفحة الخصوصية مطلوبة');
  });

  it('live preview uses the storefront renderer with sample values from /policies/values', async () => {
    await openEditor('privacy', 'سياسة الخصوصية');
    fireEvent.click(screen.getByRole('tab', { name: 'معاينة' }));
    const preview = await screen.findByTestId('page-preview');
    await waitFor(() => expect(preview.textContent).toContain('راسلنا على info@wex.test'));
    expect(within(preview).getByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeTruthy();
    expect(within(preview).queryByText(/\{\{contact_email\}\}/)).toBeNull();
  });

  it('English tab edits title_en and body_en with a counter', async () => {
    await openEditor('about', 'عن المحل');
    fireEvent.click(screen.getByRole('tab', { name: /الإنجليزية/ }));
    fireEvent.change(screen.getByLabelText('العنوان بالإنجليزية'), { target: { value: 'About' } });
    fireEvent.change(screen.getByLabelText('النص بالإنجليزية'), { target: { value: '## Hello' } });
    expect(screen.getByText('8/60000')).toBeTruthy();
    expect(screen.getByLabelText('النص بالإنجليزية').getAttribute('dir')).toBe('ltr');
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));
    await waitFor(() => expect(calls.find((c) => c.m === 'PATCH')).toBeTruthy());
    expect(calls.find((c) => c.m === 'PATCH').body).toEqual({ title_en: 'About', body_en: '## Hello' });
  });

  it('confirms before leaving with unsaved changes', async () => {
    await openEditor('about', 'عن المحل');
    fireEvent.change(screen.getByLabelText('عنوان الصفحة'), { target: { value: 'غيّرت' } });
    fireEvent.click(screen.getByRole('button', { name: 'العودة إلى قائمة الصفحات' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'مغادرة الصفحة' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'البقاء' }));
    expect(screen.getByLabelText('عنوان الصفحة').value).toBe('غيّرت');
    fireEvent.click(screen.getByRole('button', { name: 'العودة إلى قائمة الصفحات' }));
    fireEvent.click(within(await screen.findByRole('alertdialog', { name: 'مغادرة الصفحة' })).getByRole('button', { name: 'مغادرة' }));
    expect(await screen.findByText('إدارة الصفحات التعريفية والسياسات')).toBeTruthy();
  });

  it('leaves without a prompt when nothing changed', async () => {
    await openEditor('about', 'عن المحل');
    fireEvent.click(screen.getByRole('button', { name: 'العودة إلى قائمة الصفحات' }));
    expect(await screen.findByText('إدارة الصفحات التعريفية والسياسات')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('staff sees a read-only editor: one note, every field disabled, no save, restore, delete or create control', async () => {
    mount('staff');
    await screen.findByText('سياسة الخصوصية');
    expect(screen.queryByRole('button', { name: /إضافة صفحة جديدة|إنشاء الصفحة/ })).toBeNull();
    fireEvent.click(within(card('about')).getByRole('button', { name: 'عرض عن المحل' }));
    await screen.findByLabelText('نص الصفحة');
    expect(screen.getAllByText('التعديل متاح للمدير فقط')).toHaveLength(1);
    expect(screen.getByLabelText('نص الصفحة').disabled).toBe(true);
    expect(screen.getByLabelText('عنوان الصفحة').disabled).toBe(true);
    expect(screen.getByLabelText('تاريخ السريان').disabled).toBe(true);
    expect(screen.getByRole('switch').disabled).toBe(true);
    ['حفظ التغييرات', 'السجل', 'حذف', 'إنشاء الصفحة', 'استعادة هذه النسخة', 'إدراج رمز'].forEach((n) => {
      expect(screen.queryByRole('button', { name: n })).toBeNull();
    });
    expect(screen.queryByRole('region', { name: 'إجراءات الصفحة' })).toBeNull();
  });

  it('admin keeps the editing controls and no note', async () => {
    await openEditor('about', 'عن المحل');
    expect(screen.queryByText('التعديل متاح للمدير فقط')).toBeNull();
    expect(screen.getByLabelText('نص الصفحة').disabled).toBe(false);
    expect(screen.getByRole('button', { name: 'حفظ التغييرات' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'السجل' }).length).toBeGreaterThan(0);
  });
});

describe('revisions drawer', () => {
  it('lists the last 10 versions with date and length, previews without a diff, restores after confirmation', async () => {
    await openEditor('privacy', 'سياسة الخصوصية');
    fireEvent.click(screen.getAllByRole('button', { name: 'السجل' })[0]);
    const drawer = await screen.findByRole('dialog', { name: 'السجل' });
    await within(drawer).findByText('عنوان قديم 1');
    expect(within(drawer).getAllByRole('button', { name: 'استعادة هذه النسخة' })).toHaveLength(10);
    expect(within(drawer).getByText('500 حرفًا')).toBeTruthy();
    expect(drawer.querySelectorAll('time').length).toBe(10);
    fireEvent.click(within(drawer).getAllByRole('button', { name: 'معاينة' })[0]);
    expect(within(drawer).getByTestId('revision-preview').textContent).toContain('نص نسخة 1.');
    fireEvent.click(within(drawer).getAllByRole('button', { name: 'استعادة هذه النسخة' })[0]);
    const confirm = await screen.findByRole('alertdialog', { name: 'استعادة هذه النسخة' });
    expect(calls.find((c) => c.m === 'RESTORE')).toBeUndefined();
    fireEvent.click(within(confirm).getByRole('button', { name: 'استعادة' }));
    await waitFor(() => expect(calls.find((c) => c.m === 'RESTORE')).toMatchObject({ id: '1', rev: '100' }));
    expect(await screen.findByDisplayValue('عنوان مستعاد')).toBeTruthy();
  });
});
