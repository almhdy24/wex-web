import { describe, it, expect, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

vi.setConfig({ testTimeout: 60000 });
const ROOT = resolve(__dirname, '..', '..');
const LINT = join(ROOT, 'tools', 'lint_copy_all.py');

// Runs the shared copy lint over a throw-away web tree holding one source file.
function lintSource(js) {
  const dir = mkdtempSync(join(tmpdir(), 'wex-voice-'));
  try {
    mkdirSync(join(dir, 'src'), { recursive: true });
    writeFileSync(join(dir, 'src', 'zzPlanted.js'), js, 'utf8');
    const none = join(dir, 'none');
    return spawnSync('python3', [LINT, '--web', dir, '--api', none, '--app', none], { encoding: 'utf8', cwd: ROOT });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const planted = (s) => lintSource(`export const t = ${JSON.stringify(s)};\n`);

describe('copy lint: stiff phrases, plural voice, typos', () => {
  it('passes on the real tree (no first-person plural, no stiff phrases)', () => {
    const r = spawnSync('python3', [LINT, '--api', join(ROOT, 'none')], { encoding: 'utf8', cwd: ROOT });
    expect(r.stdout + r.stderr).toMatch(/lint_copy_all: 0 fail/);
    expect(r.status).toBe(0);
  });

  it.each([
    ['يرجى المحاولة لاحقًا', 'stiff-yarja'],
    ['حدث خطأ، يرجى المحاولة', 'stiff-yarja'],
    ['نقوم بمراجعة الطلب', 'stiff-naqoom'],
    ['سنقوم بتأكيد الطلب', 'plural-voice'],
    ['من فضلك قم بإدخال الرقم', 'stiff-qum-bi'],
    ['تم حفظ التغييرات', 'passive-start'],
    ['يتم رفع الصورة', 'passive-start'],
    ['الصورة جاهزة هاذا الرقم', 'typo-hatha'],
    ['هاذه الصفحة', 'typo-hatha'],
    ['جهاز جيد لاكن غالٍ', 'typo-lakin'],
    ['اشتر الان', 'alan-typo'],
  ])('FAILS on %s', (s, rule) => {
    const r = planted(s);
    expect(r.status, r.stdout).toBe(1);
    expect(r.stdout).toContain(`[${rule}]`);
  });

  it.each([
    'نحن هنا لمساعدتك',
    'لدينا أجهزة متوفرة',
    'نعرض لك آخر بيانات محفوظة',
    'نعاود المحاولة تلقائيًا',
    'نحمّل الصور الآن',
    'نعيد المحاولة بعد قليل',
    'نواصل المحاولة',
    'سنؤكد طلبك بعد التحقق',
    'ننصح بتثبيته',
    'لم نجد هذه الصفحة',
    'أخبرنا بمواصفاتك',
    'أرسله إلينا عبر واتساب',
  ])('FAILS on first-person plural: %s', (s) => {
    const r = planted(s);
    expect(r.status, r.stdout).toBe(1);
    expect(r.stdout).toContain('[plural-voice]');
  });

  it.each([
    'تواصل معنا',
    'اتصل بنا',
    'راسلنا على واتساب',
    'من نحن',
    'تم التأكيد',
    'تم التسليم',
    'أعد المحاولة بعد قليل',
    'ارفع إشعار التحويل. يتأكد طلبك بعد مراجعته.',
  ])('allows the fixed phrase or clean copy: %s', (s) => {
    const r = planted(s);
    expect(r.status, r.stdout).toBe(0);
  });

  it('planted example: fails exactly once for one bad string and is green again after the fix', () => {
    const bad = planted('يرجى إدخال رقم صحيح');
    expect(bad.status).toBe(1);
    expect(bad.stdout.match(/^FAIL /gm)).toHaveLength(1);
    expect(bad.stdout).toMatch(/zzPlanted\.js:1: \[stiff-yarja\]/);
    expect(planted('أدخل رقمًا صحيحًا').status).toBe(0);
  });

  it('is enforced on the shared strings file too', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wex-voice-json-'));
    try {
      mkdirSync(join(dir, 'docs/copy'), { recursive: true });
      mkdirSync(join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'docs/copy/strings.ar.json'), JSON.stringify({ 'x.y': 'نعرض لك الأجهزة المتوفرة' }), 'utf8');
      const none = join(dir, 'none');
      const r = spawnSync('python3', [LINT, '--web', dir, '--api', none, '--app', none], { encoding: 'utf8', cwd: ROOT });
      expect(r.status, r.stdout).toBe(1);
      expect(r.stdout).toMatch(/strings\.ar\.json:\d+: \[plural-voice\]/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
