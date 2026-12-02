import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Hero slides were deleted (the home carousel is banners only). The pattern is built from parts so this file
// does not match itself.
const WORD = ['hero', 'slide'];
const RE = new RegExp(`${WORD[0]}[-_ ]?${WORD[1]}|${WORD[0]}Slides`, 'i');
const ROOT = resolve(__dirname, '../..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'fixtures' && dir.endsWith('tests')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

describe('hero slides are gone from web and admin', () => {
  it('no source, test or script mentions them', () => {
    const hits = [];
    for (const d of ['src', 'tests', 'scripts']) {
      for (const f of walk(join(ROOT, d))) {
        if (f === __filename || !/\.(jsx?|mjs|css|json|sh)$/.test(f)) continue;
        if (RE.test(readFileSync(f, 'utf8'))) hits.push(f.replace(ROOT, ''));
      }
    }
    expect(hits).toEqual([]);
  });
  it('fixtures folder has no slide fixtures', () => {
    expect(readdirSync(join(ROOT, 'tests/fixtures')).filter((n) => RE.test(n))).toEqual([]);
  });
});
