/**
 * @vitest-environment jsdom
 *
 * The single network line: store and admin layout, neutral, one retry action, age chip, server_down extras.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('../hooks/useAppConfig', () => ({
  useAppConfig: () => ({ config: { whatsapp_number: '+249 91 234 5678', network: undefined }, loaded: true }),
  flagOn: () => true,
}));

import NetLine, { ageText } from '../net/NetLine.jsx';
import { NetProvider } from '../net/NetProvider.jsx';
import { STRINGS } from '../strings.g.js';

function stubMonitor(initial) {
  let state = { kind: null, since: 0, snapshotAt: null, ...initial };
  const subs = new Set();
  return {
    getState: () => state,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    set(next) { state = { ...state, ...next }; subs.forEach((fn) => fn()); },
    retryNow: vi.fn(),
    setConfig: vi.fn(), hint: vi.fn(), visibilityChanged: vi.fn(), destroy: vi.fn(),
  };
}

function mount(monitor, props) {
  return render(<NetProvider monitor={monitor}><NetLine {...props} /></NetProvider>);
}

afterEach(cleanup);

const KINDS = ['slow_network', 'slow_server', 'no_internet', 'device_offline', 'server_down'];

describe.each(['store', 'admin'])('NetLine (%s layout)', (layout) => {
  it('is an empty polite status region when healthy', () => {
    mount(stubMonitor(), { layout });
    const region = screen.getByRole('status', { hidden: true });
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.hasAttribute('hidden')).toBe(true);
    expect(region.textContent).toBe('');
  });

  it.each(KINDS)('%s: one line, its own copy, one retry action, nothing red', (kind) => {
    const monitor = stubMonitor({ kind, since: 1 });
    mount(monitor, { layout });
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    // the admin has its own server_down wording (no storefront "order on WhatsApp")
    const key = layout === 'admin' && kind === 'server_down' ? 'net.admin_server_down' : `net.${kind}`;
    expect(region.textContent).toContain(STRINGS[key]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const retry = within(region).getByRole('button', { name: STRINGS['net.retry'] });
    fireEvent.click(retry);
    expect(monitor.retryNow).toHaveBeenCalledTimes(1);
    // neutral: no danger/error/warning class, no inline colour
    expect(region.outerHTML).not.toMatch(/danger|error|warn|red|banner/i);
    expect(region.getAttribute('style')).toBeNull();
    expect(region.className).toContain(layout === 'admin' ? 'admin' : 'store');
  });

  it('age chip shows the saved copy age when offline with cached data', () => {
    const at = Date.now() - 5 * 60 * 1000;
    mount(stubMonitor({ kind: 'no_internet', since: 1, snapshotAt: at }), { layout });
    expect(screen.getByText(ageText(at))).toBeTruthy();
    expect(ageText(at)).toBe('آخر تحديث قبل 5 دقائق');
  });

  it('no age chip without a saved copy, and none for slow states', () => {
    mount(stubMonitor({ kind: 'no_internet', since: 1 }), { layout });
    expect(screen.queryByText(/آخر تحديث/)).toBeNull();
    cleanup();
    mount(stubMonitor({ kind: 'slow_network', since: 1, snapshotAt: Date.now() - 1000 }), { layout });
    expect(screen.queryByText(/آخر تحديث/)).toBeNull();
  });

  it('server_down offers view saved data, and shop WhatsApp in the store only', () => {
    const onViewSaved = vi.fn();
    mount(stubMonitor({ kind: 'server_down', since: 1, snapshotAt: Date.now() - 60000 }), { layout, onViewSaved });
    if (layout === 'store') {
      const wa = screen.getByRole('link', { name: STRINGS['net.whatsapp'] });
      expect(wa.getAttribute('href')).toBe('https://wa.me/249912345678');
    } else {
      expect(screen.queryByRole('link', { name: STRINGS['net.whatsapp'] })).toBeNull();
      expect(screen.getByRole('status').textContent).not.toMatch(/اطلب عبر واتساب/);
    }
    fireEvent.click(screen.getByRole('button', { name: STRINGS['net.viewSaved'] }));
    expect(onViewSaved).toHaveBeenCalled();
  });

  it('other states have no WhatsApp or view saved', () => {
    mount(stubMonitor({ kind: 'no_internet', since: 1, snapshotAt: Date.now() }), { layout, onViewSaved: () => {} });
    expect(screen.queryByRole('link', { name: STRINGS['net.whatsapp'] })).toBeNull();
    expect(screen.queryByRole('button', { name: STRINGS['net.viewSaved'] })).toBeNull();
  });

  it('back_online is a note without actions', () => {
    mount(stubMonitor({ kind: 'back_online', since: 1 }), { layout });
    expect(screen.getByRole('status').textContent).toBe(STRINGS['net.back_online']);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('updates when the monitor changes', () => {
    const monitor = stubMonitor();
    mount(monitor, { layout });
    React.act(() => monitor.set({ kind: 'device_offline', since: 5 }));
    expect(screen.getByRole('status').textContent).toContain(STRINGS['net.device_offline']);
    React.act(() => monitor.set({ kind: null }));
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('');
  });
});

describe('placement and style', () => {
  const read = (p) => readFileSync(resolve(__dirname, '..', p), 'utf8');
  it('both layouts render the same line under their header', () => {
    expect(read('layouts/StoreLayout.jsx')).toMatch(/<NetLine layout="store" onViewSaved=\{viewSaved\} \/>/);
    expect(read('components/admin/AdminShell.jsx')).toMatch(/<\/header>\s*<NetLine layout="admin" onViewSaved=\{viewSaved\} \/>/);
  });
  it('css: neutral tokens and logical properties only', () => {
    const css = read('net/NetLine.module.css');
    expect(css).not.toMatch(/danger|\bred\b|#[0-9a-f]{3,6}\b|rgb\(/i);
    expect(css).not.toMatch(/\b(margin|padding)-(left|right)|\b(left|right):|text-align:\s*(left|right)|\bwidth:|(^|[^-])\bheight:/);
  });
});
