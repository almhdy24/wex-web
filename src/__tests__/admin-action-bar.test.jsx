// @vitest-environment jsdom
// Action bars are always visible: keyboard state logic, <html data-kbd> wiring and the no-hide CSS contract.
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import useKeyboardInset, { keyboardState, applyKeyboardState } from '../components/admin/keyboardInset';

afterEach(() => { cleanup(); delete window.visualViewport; document.documentElement.removeAttribute('data-kbd'); document.documentElement.style.removeProperty('--kb-inset'); });
const read = (p) => readFileSync(resolve(__dirname, '../..', p), 'utf8');

describe('keyboardState', () => {
  it('closed when the visual viewport fills the window', () => {
    expect(keyboardState({ innerHeight: 800, vvHeight: 800 })).toEqual({ mode: 'closed', inset: 0 });
    expect(keyboardState({ innerHeight: 800, vvHeight: 760 })).toEqual({ mode: 'closed', inset: 0 }); // browser toolbar, not a keyboard
  });
  it('open: the bar sits at the keyboard top (inset = covered pixels, panned viewport included)', () => {
    expect(keyboardState({ innerHeight: 800, vvHeight: 480 })).toEqual({ mode: 'open', inset: 320 });
    expect(keyboardState({ innerHeight: 800, vvHeight: 480, vvTop: 40 })).toEqual({ mode: 'open', inset: 280 });
  });
  it('small: too little room above the keyboard, the bar goes inline', () => {
    expect(keyboardState({ innerHeight: 600, vvHeight: 290 }).mode).toBe('small');
  });
});

describe('useKeyboardInset', () => {
  function fakeViewport(h) {
    const l = {};
    return { height: h, offsetTop: 0, addEventListener: (e, f) => { l[e] = f; }, removeEventListener: () => {}, fire: (e) => l[e]?.() };
  }
  const Probe = () => { useKeyboardInset(); return null; };
  it('mirrors the viewport into <html data-kbd> and --kb-inset, and never hides anything', async () => {
    const vv = fakeViewport(800);
    window.visualViewport = vv;
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    render(<Probe />);
    expect(document.documentElement.dataset.kbd).toBe('closed');
    vv.height = 470;
    vv.fire('resize');
    await new Promise((r) => requestAnimationFrame(() => r()));
    expect(document.documentElement.dataset.kbd).toBe('open');
    expect(document.documentElement.style.getPropertyValue('--kb-inset')).toBe('330px');
    vv.height = 800;
    vv.fire('resize');
    await new Promise((r) => requestAnimationFrame(() => r()));
    expect(document.documentElement.dataset.kbd).toBe('closed');
  });
  it('applyKeyboardState is idempotent', () => {
    applyKeyboardState(document.documentElement, { mode: 'open', inset: 100 });
    applyKeyboardState(document.documentElement, { mode: 'open', inset: 100 });
    expect(document.documentElement.dataset.kbd).toBe('open');
  });
});

describe('contract: no rule or component hides an action bar', () => {
  it('the product form no longer hides the save bar while a field has focus (root cause of the vanishing bar)', () => {
    expect(read('src/pages/admin/productForm/ProductForm.module.css')).not.toMatch(/data-kbd[^{]*stickyBottomBar[^{]*\{[^}]*display:\s*none/s);
  });
  it('admin.css moves bars above the keyboard or inline, and every bar carries data-action-bar', () => {
    const css = read('src/styles/admin.css');
    expect(css).toMatch(/html\[data-kbd='open'\][^{]*\{[^}]*var\(--kb-inset/s);
    expect(css).toMatch(/html\[data-kbd='small'\][^{]*\{[^}]*position:\s*static/s);
    ['src/pages/admin/productForm/SaveBar.jsx', 'src/components/admin/StickyActionBar.jsx', 'src/features/orders/OrderActionBar.jsx', 'src/pages/admin/AdminPromotionFormPage.jsx', 'src/pages/admin/AdminPaymentsPage.jsx']
      .forEach((f) => expect(read(f), f).toContain('data-action-bar'));
  });
});
