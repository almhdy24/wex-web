// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import Picker from '../components/admin/Picker';

afterEach(cleanup);

const few = [{ value: '4', label: '4 GB' }, { value: '8', label: '8 GB' }, { value: '16', label: '16 GB' }];
const mid = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 4), label: `الجيل ${i + 4}` }));
const many = Array.from({ length: 40 }, (_, i) => ({ value: String(i + 4), label: `الجيل ${i + 4}` }));

function Host(props) {
  const [v, setV] = useState(props.initial ?? '');
  const [o, setO] = useState('');
  return <Picker ariaLabel="الحقل" value={v} onChange={(x) => { setV(x); props.spy?.(x); }} otherText={o} onOtherText={setO} {...props} />;
}

describe('Picker chips (up to 8 options)', () => {
  it('renders radio chips, no text input, and selects on tap', () => {
    const spy = vi.fn();
    render(<Host options={few} spy={spy} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '8 GB' }));
    expect(spy).toHaveBeenCalledWith('8');
    expect(screen.getByRole('radio', { name: '8 GB' }).getAttribute('aria-checked')).toBe('true');
  });
  it('shows a saved value that is not in the list as the current selection, without an error', () => {
    render(<Host options={few} initial="24 GB" />);
    expect(screen.getByRole('radio', { name: '24 GB' }).getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  });
  it('maps a typed legacy value to the canonical option', () => {
    render(<Host options={few} initial="16gb" />);
    expect(screen.getByRole('radio', { name: '16 GB' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
  it('"other" chip reveals a text box and keeps the typed value', () => {
    render(<Host options={few} allowOther />);
    fireEvent.click(screen.getByRole('radio', { name: 'أخرى' }));
    const box = screen.getByPlaceholderText('اكتب القيمة');
    fireEvent.change(box, { target: { value: '24 GB' } });
    expect(box.value).toBe('24 GB');
  });
});

describe('Picker native select (9 to 30 options)', () => {
  it('renders a native select, never a text input, and no keyboard-opening control', () => {
    const spy = vi.fn();
    render(<Host options={mid} spy={spy} />);
    const sel = screen.getByRole('combobox');
    expect(sel.tagName).toBe('SELECT');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.change(sel, { target: { value: '10' } });
    expect(spy).toHaveBeenCalledWith('10');
    fireEvent.change(sel, { target: { value: '' } });
    expect(spy).toHaveBeenLastCalledWith('');
  });
  it('maps a typed legacy value, keeps an unknown saved value selectable, and offers other', () => {
    render(<Host options={[{ value: '16', label: '16 GB' }, ...mid]} initial="16gb" allowOther />);
    expect(screen.getByRole('combobox').value).toBe('16');
    cleanup();
    render(<Host options={mid} initial="الجيل 99" allowOther />);
    expect(screen.getByRole('combobox').value).toBe('الجيل 99');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'other' } });
    expect(screen.getByPlaceholderText('اكتب القيمة')).toBeTruthy();
  });
});

describe('Picker sheet (more than 30 options)', () => {
  it('opens from a button, focuses the dialog, filters with search and selects then closes', () => {
    const spy = vi.fn();
    render(<Host options={many} spy={spy} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    const trigger = screen.getByRole('button', { name: /الحقل/ });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialog);
    expect(dialog.getAttribute('dir')).toBeNull();
    expect(dialog.parentElement.getAttribute('dir')).toBe('rtl');
    fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'الجيل 10' } });
    expect(within(dialog).getAllByRole('option')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: /الجيل 10/ }));
    expect(spy).toHaveBeenCalledWith('10');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: /الجيل 10/ })).toBeTruthy();
  });
  it('closes on Escape and on backdrop tap without changing the value', () => {
    const spy = vi.fn();
    render(<Host options={many} spy={spy} />);
    fireEvent.click(screen.getByRole('button', { name: /الحقل/ }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /الحقل/ }));
    fireEvent.click(screen.getByTestId('picker-backdrop'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
  it('does not force the keyboard: search is not auto-focused', () => {
    render(<Host options={many} />);
    fireEvent.click(screen.getByRole('button', { name: /الحقل/ }));
    expect(document.activeElement).not.toBe(screen.getByRole('searchbox'));
  });
  it('offers "other" in the sheet and shows the saved legacy value on the button', () => {
    render(<Host options={many} allowOther initial="الجيل 99" />);
    expect(screen.getByRole('button', { name: /الجيل 99/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /الجيل 99/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'أخرى' }));
    expect(screen.getByPlaceholderText('اكتب القيمة')).toBeTruthy();
  });
  it('creates a new option from the typed text', async () => {
    const onCreate = vi.fn().mockResolvedValue({ value: '99', label: 'ماركة جديدة' });
    const spy = vi.fn();
    render(<Host options={many} onCreate={onCreate} spy={spy} />);
    fireEvent.click(screen.getByRole('button', { name: /الحقل/ }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ماركة جديدة' } });
    fireEvent.click(screen.getByRole('button', { name: /إضافة/ }));
    await screen.findByRole('button', { name: /الحقل/ });
    expect(onCreate).toHaveBeenCalledWith('ماركة جديدة');
    expect(spy).toHaveBeenCalledWith('99');
  });
});

describe('SpecFieldRenderer uses the Picker', () => {
  it('a select spec field with a saved off-list value is editable and shows no error', async () => {
    const { default: SpecFieldRenderer } = await import('../pages/admin/productForm/SpecFieldRenderer');
    const field = { key: 'ram_gb', label: 'حجم الرام', type: 'select', allow_other: true, options: few };
    const onChange = vi.fn();
    render(<SpecFieldRenderer field={field} specs={{ ram_gb: '24 GB' }} onChange={onChange} />);
    expect(screen.getByRole('radio', { name: '24 GB' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '8 GB' }));
    expect(onChange).toHaveBeenCalledWith('ram_gb', '8');
  });
});
