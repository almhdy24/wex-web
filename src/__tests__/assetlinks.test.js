// Android App Links: the build output must serve /.well-known/assetlinks.json (dot folders are easy to lose in copy
// and zip steps) and both .htaccess files must keep it out of the SPA, as JSON, uncached. scripts/check-assetlinks.mjs
// runs after every `npm run build`; here it is run against good and broken build folders.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const SCRIPT = join(ROOT, 'scripts/check-assetlinks.mjs');
const SRC = join(ROOT, 'public/.well-known/assetlinks.json');
let dir;
const run = (env = {}) => spawnSync(process.execPath, [SCRIPT, dir], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env } });
const build = ({ file = true, htaccess = readFileSync(join(ROOT, 'public/.htaccess'), 'utf8') } = {}) => {
  if (file) { mkdirSync(join(dir, '.well-known'), { recursive: true }); copyFileSync(SRC, join(dir, '.well-known/assetlinks.json')); }
  writeFileSync(join(dir, '.htaccess'), htaccess);
};
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'wex-al-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('assetlinks build check', () => {
  it('passes for a build that has the file and the rules', () => {
    build();
    const r = run();
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });
  it('fails when the build output lacks .well-known/assetlinks.json', () => {
    build({ file: false });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/missing .*\.well-known\/assetlinks\.json/);
  });
  it('fails when a fingerprint placeholder is left', () => {
    build();
    const f = join(dir, '.well-known/assetlinks.json');
    writeFileSync(f, readFileSync(f, 'utf8').replace('"97:E2', '"PASTE_UPLOAD_KEY_SHA256_FROM_PLAY_CONSOLE", "97:E2'));
    const r = run();
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/placeholder/);
  });
  it('fails when the web .htaccess lacks the /.well-known/ rule', () => {
    build({ htaccess: readFileSync(join(ROOT, 'public/.htaccess'), 'utf8').replace(/ {2}RewriteRule \^\\\.well-known\/ - \[L\]\n/, '') });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/fall through to the SPA/);
  });
  it('fails when the release root .htaccess dot-file guard does not exempt /.well-known/', () => {
    build();
    const root = readFileSync(resolve(ROOT, '../wex-api/deploy/heliohost/root.htaccess'), 'utf8')
      .replace('    RewriteCond %{REQUEST_URI} !^/\\.well-known/\n    RewriteRule (^|/)\\. - [F,L]', '    RewriteRule (^|/)\\. - [F,L]');
    const p = join(dir, 'root.htaccess');
    writeFileSync(p, root);
    const r = run({ WEX_ROOT_HTACCESS: p });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/dot-file guard/);
  });
  it('the source file holds only the package and public fingerprints (the 3 live ones + the CI upload key)', () => {
    const j = JSON.parse(readFileSync(SRC, 'utf8'));
    expect(j[0].target.package_name).toBe('com.wextechnology.wex_app');
    expect(j[0].relation).toEqual(['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds']);
    expect(j[0].target.sha256_cert_fingerprints).toEqual([
      '6F:F5:E0:8D:3F:E6:7A:A6:D8:1E:16:CA:1E:00:26:FE:11:FD:39:FB:75:25:59:3B:38:D5:DD:BE:0E:2D:4A:E3', // Play app signing
      'F8:F8:AE:96:63:67:9C:A8:E6:94:A9:00:D3:01:F4:8B:07:E6:0C:15:6F:68:23:D8:98:1D:48:92:A3:F5:05:8A', // live file (owner)
      '55:03:B1:B2:9F:F3:C0:88:56:53:EA:5E:A8:62:DC:87:0C:57:E6:F0:AF:9F:BE:80:FD:24:D4:4A:3E:59:93:C3', // live file (owner)
      '97:E2:34:69:7D:D9:41:CA:86:ED:A8:96:FD:03:D8:A4:2B:C1:B2:88:84:ED:E4:71:BC:66:0F:F1:00:B8:69:34', // upload key (CI APKs)
    ]);
  });
});
