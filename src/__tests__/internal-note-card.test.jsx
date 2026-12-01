/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import fs from 'node:fs';
import { render, screen, fireEvent, act } from '@testing-library/react';
import InternalNoteCard from '../features/orders/InternalNoteCard';
import { buildTimelineRows } from '../features/orders/timelineView';

describe('InternalNoteCard', () => {
  it('title, helper and placeholder are three different texts; 3 rows; no resize handle', () => {
    render(<InternalNoteCard onSave={() => Promise.resolve()} />);
    expect(screen.getByRole('heading', { name: 'ملاحظة داخلية' })).toBeTruthy();
    expect(screen.getByText('لا تظهر للعميل')).toBeTruthy();
    const ta = screen.getByLabelText('نص الملاحظة');
    expect(ta.getAttribute('placeholder')).toBe('اكتب ملاحظة للفريق');
    expect(ta.getAttribute('rows')).toBe('3');
    expect(fs.readFileSync('src/features/orders/internalNote.module.css', 'utf8')).toMatch(/\.textarea \{[^}]*resize: none/);
  });

  it('save is disabled while empty or blank, enabled with text', () => {
    render(<InternalNoteCard onSave={() => Promise.resolve()} />);
    const btn = screen.getByRole('button', { name: 'حفظ الملاحظة' });
    expect(btn.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('نص الملاحظة'), { target: { value: '   ' } });
    expect(btn.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('نص الملاحظة'), { target: { value: 'اتصلت بالعميل' } });
    expect(btn.disabled).toBe(false);
  });

  it('Ctrl+Enter does not save; the button saves once and shows loading', async () => {
    let done;
    const onSave = vi.fn(() => new Promise((r) => { done = r; }));
    render(<InternalNoteCard onSave={onSave} />);
    const ta = screen.getByLabelText('نص الملاحظة');
    fireEvent.change(ta, { target: { value: 'ملاحظة' } });
    fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(ta, { key: 'Enter', metaKey: true });
    expect(onSave).not.toHaveBeenCalled();
    const btn = screen.getByRole('button', { name: 'حفظ الملاحظة' });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('ملاحظة');
    expect(btn.disabled).toBe(true);
    await act(async () => { done(); });
    expect(ta.value).toBe('');
  });

  it("shows the server's 422 note error inline and keeps the text", async () => {
    const err = Object.assign(new Error('x'), { status: 422, fields: { note: ['الملاحظة طويلة.'] } });
    render(<InternalNoteCard onSave={() => Promise.reject(err)} />);
    const ta = screen.getByLabelText('نص الملاحظة');
    fireEvent.change(ta, { target: { value: 'نص' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'حفظ الملاحظة' })); });
    expect(screen.getByRole('alert').textContent).toBe('الملاحظة طويلة.');
    expect(ta.value).toBe('نص');
  });

  it('lists saved notes with author and time, and the note is also a timeline event', () => {
    const notes = [{ id: 2, author_name: 'سارة', text: 'العميل سيستلم غداً', created_at: '2026-12-01T10:00:00Z' }, { id: 1, author_name: null, text: 'تم التحقق', created_at: '2026-11-20T10:00:00Z' }];
    render(<InternalNoteCard notes={notes} onSave={() => Promise.resolve()} />);
    expect(screen.getByText('العميل سيستلم غداً')).toBeTruthy();
    expect(screen.getByText(/سارة/)).toBeTruthy();
    expect(screen.getByText(/فريق المتجر/)).toBeTruthy();
    const [row] = buildTimelineRows([{ id: 5, type: 'note_added', event_type: 'internal_note', actor_type: 'staff', actor_name: 'سارة', note: 'العميل سيستلم غداً', created_at: '2026-12-01T10:00:00Z' }]);
    expect(row.meta.label).toBe('ملاحظة داخلية');
    expect(row.description).toBe('العميل سيستلم غداً');
  });
});
