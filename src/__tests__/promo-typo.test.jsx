import { describe, it, expect, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fixAlan, hasAlanTypo, fixPromoTypos, payloadFrom, EMPTY_PROMO, TYPO_NOTE } from '../pages/admin/promotions/promoLogic';

vi.setConfig({ testTimeout: 60000 });
const BAD = 'الان';
const GOOD = 'الآن';

describe('typo for "now" in the banner form', () => {
  it('detects and fixes only the standalone word', () => {
    expect(hasAlanTypo(`تصفح ${BAD}`)).toBe(true);
    expect(fixAlan(`تصفح ${BAD}`)).toBe(`تصفح ${GOOD}`);
    expect(fixAlan(`${BAD} وفي ${BAD}`)).toBe(`${GOOD} وفي ${GOOD}`);
    expect(hasAlanTypo(`تصفح ${GOOD}`)).toBe(false);
    expect(hasAlanTypo('الانتقال إلى حسابي')).toBe(false);
    expect(fixAlan('في الانتظار')).toBe('في الانتظار');
  });
  it('fixes title, subtitle and button text and reports which changed', () => {
    const { form, fixed } = fixPromoTypos({ ...EMPTY_PROMO, title: `عرض ${BAD}`, subtitle: 'سليم', cta_label: `اطلب ${BAD}` });
    expect(form.title).toBe(`عرض ${GOOD}`);
    expect(form.cta_label).toBe(`اطلب ${GOOD}`);
    expect(fixed).toEqual(['title', 'cta_label']);
    expect(TYPO_NOTE).toContain(GOOD);
  });
  it('the saved payload is fixed even without a blur', () => {
    expect(payloadFrom({ ...EMPTY_PROMO, title: `عرض ${BAD}` }).title).toBe(`عرض ${GOOD}`);
  });
});

describe('shared copy lint: typo for "now"', () => {
  const run = (text) => {
    const d = mkdtempSync(join(tmpdir(), 'copy-'));
    try {
      mkdirSync(join(d, 'src'), { recursive: true });
      mkdirSync(join(d, 'api')); mkdirSync(join(d, 'app'));
      writeFileSync(join(d, 'src', 'Z.jsx'), `export const a = '${text}';\n`);
      return spawnSync('python3', [resolve(__dirname, '..', '..', 'tools', 'lint_copy_all.py'), '--web', d, '--api', join(d, 'api'), '--app', join(d, 'app')], { encoding: 'utf8' });
    } finally { rmSync(d, { recursive: true, force: true }); }
  };
  it('fails on the typo', () => {
    const r = run(`تصفح ${BAD}`);
    expect(r.stdout + r.stderr).toMatch(/\[alan-typo\]/);
    expect(r.status).toBe(1);
  });
  it('passes the correct word and real words that start with the same letters', () => {
    expect(run(`تصفح ${GOOD}`).status).toBe(0);
    expect(run('الانتقال إلى حسابي').status).toBe(0);
  });
});
