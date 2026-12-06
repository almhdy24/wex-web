#!/usr/bin/env node
// Fails (exit 1) unless the web build output serves Android App Links correctly:
//  - <dist>/.well-known/assetlinks.json exists, is valid JSON for com.wextechnology.wex_app, carries the Play app
//    signing SHA-256, every fingerprint is a real SHA-256, and NO placeholder is left (PASTE_..., <...>, TODO);
//  - <dist>/.htaccess and the release root .htaccess (wex-api/deploy/heliohost/root.htaccess when present) keep
//    /.well-known/ out of the SPA/API rewrites, force application/json and disable caching.
// Usage: node scripts/check-assetlinks.mjs [distDir] [extra .htaccess ...]   (run by `npm run build`)
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const PACKAGE = 'com.wextechnology.wex_app';
const APP_SIGNING = '6F:F5:E0:8D:3F:E6:7A:A6:D8:1E:16:CA:1E:00:26:FE:11:FD:39:FB:75:25:59:3B:38:D5:DD:BE:0E:2D:4A:E3';
const SHA256 = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const PLACEHOLDER = /PASTE|PLACEHOLDER|TODO|<[^>]*>|X{2}:/i;

const dist = resolve(process.argv[2] || 'dist');
const errors = [];
const file = join(dist, '.well-known', 'assetlinks.json');

if (!existsSync(file)) {
  errors.push(`missing ${file} (public/.well-known/assetlinks.json was not copied into the build)`);
} else {
  const raw = readFileSync(file, 'utf8');
  if (PLACEHOLDER.test(raw)) errors.push('assetlinks.json still contains a placeholder: paste the real SHA-256 from Play Console > App integrity');
  let json = null;
  try { json = JSON.parse(raw); } catch (e) { errors.push(`assetlinks.json is not valid JSON: ${e.message}`); }
  if (json) {
    const entry = Array.isArray(json) ? json.find((x) => x?.target?.package_name === PACKAGE) : null;
    if (!entry) errors.push(`no entry for ${PACKAGE}`);
    else {
      if (entry.target.namespace !== 'android_app') errors.push('target.namespace must be android_app');
      if (!entry.relation?.includes('delegate_permission/common.handle_all_urls')) errors.push('relation handle_all_urls missing');
      const fps = entry.target.sha256_cert_fingerprints || [];
      fps.filter((f) => !SHA256.test(f)).forEach((f) => errors.push(`not a SHA-256 fingerprint: ${f}`));
      if (!fps.includes(APP_SIGNING)) errors.push('the Play app signing SHA-256 (6F:F5:...) is missing');
      if (new Set(fps).size !== fps.length) errors.push('duplicate fingerprint');
    }
    if (/private|password|BEGIN /i.test(raw)) errors.push('assetlinks.json must hold public fingerprints only');
  }
}

const rules = (path, label) => {
  if (!existsSync(path)) return errors.push(`${label}: ${path} not found`);
  const h = readFileSync(path, 'utf8');
  if (!/RewriteRule \^\\\.well-known\/ - \[L\]/.test(h)) errors.push(`${label}: no "RewriteRule ^\\.well-known/ - [L]" (the file would fall through to the SPA)`);
  if (!/<Files "assetlinks\.json">\s*ForceType application\/json/.test(h)) errors.push(`${label}: assetlinks.json is not forced to application/json`);
  if (!/assetlinks\.json'"?>?[\s\S]*?Cache-Control "no-store/.test(h)) errors.push(`${label}: assetlinks.json is not excluded from caching`);
  const guard = h.match(/RewriteRule \(\^\|\/\)\\\. - \[F,L\]/);
  if (guard && !/RewriteCond %\{REQUEST_URI\} !\^\/\\\.well-known\/\s*\n\s*RewriteRule \(\^\|\/\)\\\. - \[F,L\]/.test(h)) errors.push(`${label}: the dot-file guard does not exempt /.well-known/`);
  // the exemption must come before the SPA fallback
  const at = h.search(/RewriteRule \^\\\.well-known\//);
  const spa = h.search(/RewriteRule \^ index\.html/);
  if (at !== -1 && spa !== -1 && at > spa) errors.push(`${label}: the /.well-known/ rule comes after the SPA fallback`);
};
rules(join(dist, '.htaccess'), 'web .htaccess');
const root = process.env.WEX_ROOT_HTACCESS || resolve('../wex-api/deploy/heliohost/root.htaccess');
if (existsSync(root) || process.env.WEX_ROOT_HTACCESS) rules(root, 'release root .htaccess');
process.argv.slice(3).forEach((p, i) => rules(resolve(p), `extra .htaccess ${i + 1}`));

if (errors.length) {
  console.error('❌ assetlinks check failed:');
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`✅ assetlinks: ${file} OK, .htaccess rules OK`);
