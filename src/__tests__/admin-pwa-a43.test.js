import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { markDirty, clearDirty, clearAllDirty, hasUnsaved, subscribeUnsaved } from '../features/undo/unsavedStore';

const readJson = (p) => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), 'utf8'));

describe('manifests (A43)', () => {
  it('both manifests allow any orientation and carry a stable id', () => {
    const store = readJson('public/manifest.webmanifest');
    const admin = readJson('public/admin-manifest.webmanifest');
    expect(store.orientation).toBe('any');
    expect(admin.orientation).toBe('any');
    expect(store.id).toBe('/');
    expect(admin.id).toBe('/admin/');
    expect(store.id).not.toBe(admin.id);
  });

  it('admin shortcuts stay inside the admin scope', () => {
    const admin = readJson('public/admin-manifest.webmanifest');
    expect(admin.shortcuts.length).toBeGreaterThanOrEqual(3);
    admin.shortcuts.forEach((s) => {
      expect(s.url.startsWith(admin.scope)).toBe(true);
      expect(s.name).toBeTruthy();
    });
    expect(admin.shortcuts.some((s) => s.url.includes('payment_review'))).toBe(true);
  });
});

describe('unsaved edits registry blocks update reloads', () => {
  beforeEach(() => clearAllDirty());

  it('tracks dirty keys and notifies', () => {
    const fn = vi.fn();
    const off = subscribeUnsaved(fn);
    expect(hasUnsaved()).toBe(false);
    markDirty('a');
    markDirty('a');
    expect(hasUnsaved()).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
    clearDirty('a');
    expect(hasUnsaved()).toBe(false);
    off();
  });

  it('forgets forms that left the page', () => {
    const form = { isConnected: true };
    markDirty(form);
    expect(hasUnsaved()).toBe(true);
    form.isConnected = false;
    expect(hasUnsaved()).toBe(false);
  });

  it('clearAllDirty drops everything on route change', () => {
    markDirty('a');
    markDirty('b');
    clearAllDirty();
    expect(hasUnsaved()).toBe(false);
  });
});
