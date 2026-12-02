import { describe, it, expect, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

vi.setConfig({ testTimeout: 60000 }); // the lint scans three repos in a child process; slow under a full parallel run
const ROOT = resolve(__dirname, '..', '..');
const LINT = join(ROOT, 'tools', 'lint_returns.py');
const py = (args) => spawnSync('python3', [LINT, ...args], { encoding: 'utf8', cwd: ROOT });
const text = (s) => py(['--text', s]);

describe('shared policy strings', () => {
  it('policy.returnWindow and policy.refundMethod keep the owner decision (no returns after receipt, refund to the paying account)', () => {
    const strings = JSON.parse(readFileSync(join(ROOT, 'docs/copy/strings.ar.json'), 'utf8'));
    expect(strings['policy.returnWindow']).toContain('لا يوجد إرجاع بعد الاستلام');
    expect(strings['policy.returnWindow']).toContain('عيب تقني واضح');
    expect(strings['policy.refundMethod']).toContain('الحساب الذي حوّل منه العميل');
  });
});

describe('returns lint (owner policy: no returns after receipt)', () => {
  it('passes on the real tree', () => {
    const r = py([]);
    expect(r.stdout + r.stderr).toMatch(/lint_returns: 0 fail/);
    expect(r.status).toBe(0);
  });

  it.each([
    ['يمكن إرجاع الجهاز خلال 7 أيام من الاستلام.', 'returns-period'],
    ['مدة الاسترجاع 14 يومًا.', 'returns-period'],
    ['Returns are accepted within 30 days.', 'returns-period'],
    ['يُرد المبلغ خلال أيام قليلة.', 'returns-window'],
    ['Refund within a few days.', 'returns-window'],
    ['تُخصم رسوم إعادة التخزين من مبلغ الإرجاع.', 'returns-restocking'],
    ['A 10% restocking fee applies to every return.', 'returns-restocking'],
    ['نقبل الإرجاع بعد الاستلام.', 'returns-accepted'],
    ['يمكنك استبدال الجهاز بعد الاستلام.', 'returns-accepted'],
    ['We accept returns after delivery.', 'returns-accepted'],
  ])('FAILS when a contradicting sentence is injected: %s', (sentence, rule) => {
    const r = text(sentence);
    expect(r.status, r.stdout).toBe(1);
    expect(r.stdout).toContain(`[${rule}]`);
  });

  it.each([
    'عاين الجهاز عند الاستلام. إذا ظهر فيه عيب تقني واضح يُرد إليك المبلغ فورًا، ولا إرجاع بعد الاستلام.',
    'There are no returns after receipt. A clear technical defect not stated on the device page is refunded in full.',
    'هل يمكن إرجاع الجهاز بعد الاستلام؟',
    'يُرد المبلغ المدفوع كاملًا، بالتحويل إلى الحساب الذي حوّل منه العميل.',
    'ينتهي تثبيت السعر بعد 4 ساعات.',
  ])('does not flag the policy itself: %s', (sentence) => {
    const r = text(sentence);
    expect(r.status, r.stdout).toBe(0);
  });

  it('FAILS on a contradicting sentence injected into a copy of the strings file, and is green again once removed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wex-returns-'));
    try {
      mkdirSync(join(dir, 'docs/copy'), { recursive: true });
      const src = readFileSync(join(ROOT, 'docs/copy/strings.ar.json'), 'utf8');
      const file = join(dir, 'docs/copy/strings.ar.json');
      writeFileSync(file, src);
      const args = ['--web', dir, '--api', join(dir, 'none'), '--app', join(dir, 'none')];
      expect(py(args).status).toBe(0);
      const bad = JSON.parse(src);
      bad['product.saleNote'] += ' ويمكن الإرجاع خلال 7 أيام.';
      writeFileSync(file, JSON.stringify(bad, null, 2));
      const r = py(args);
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/strings\.ar\.json:\d+: \[returns-period\]/);
      writeFileSync(file, src);
      expect(py(args).status).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('shows the shared note on the product page and in the checkout review step', () => {
    ['src/pages/store/ProductDetailPage.jsx', 'src/pages/store/CheckoutPage.jsx'].forEach((f) => {
      expect(readFileSync(join(ROOT, f), 'utf8')).toContain("copy('product.returnNote')");
    });
  });
});
