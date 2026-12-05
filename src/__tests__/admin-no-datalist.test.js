import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
  return /\.(jsx?|tsx?)$/.test(n) ? [p] : [];
});

describe('no datalist or text-with-list controls (unreliable on Android PWAs)', () => {
  const files = walk(ROOT);
  it('src has no <datalist> and no list= attribute', () => {
    const bad = files.filter((f) => /<datalist|<[a-zA-Z][^>]*\slist=/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('admin screens use the shared Picker (the only file allowed a native <select>), never the old text Combobox', () => {
    const admin = files.filter((f) => /[\\/](pages[\\/]admin|components[\\/]admin|features[\\/](settings|media|orders))[\\/]/.test(f));
    const bad = admin.filter((f) => !/components[\\/]admin[\\/]Picker\.jsx$/.test(f) && /<select[\s>]|admin\/Combobox|from '\.\/Combobox'/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
