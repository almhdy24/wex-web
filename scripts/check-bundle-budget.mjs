#!/usr/bin/env node
// Route JS budget (gzip of every chunk a storefront route loads on a cold visit: entry + route + their static imports),
// read from the Vite manifest. Fails the build when a route goes over its CEILING. TARGET is the goal from
// docs/PERFORMANCE-BASELINE.md; the ceilings sit just above what Round C.7 measured, so the size can only go down.
// Usage: node scripts/check-bundle-budget.mjs [distDir]   (run by `npm run build`)
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

export const TARGET_KB = 150;
export const CEILING_KB = {
  'src/pages/store/HomePage.jsx': 168,
  'src/pages/store/CatalogPage.jsx': 176,
  'src/pages/store/ProductDetailPage.jsx': 178,
  'src/pages/store/CartPage.jsx': 162,
  'src/pages/store/CheckoutPage.jsx': 172,
};

export function routeSizes(dist) {
  const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
  const gz = (f) => gzipSync(readFileSync(join(dist, f)), { level: 9 }).length;
  const closure = (keys) => {
    const seen = new Set();
    const stack = [...keys];
    while (stack.length) {
      const k = stack.pop();
      if (seen.has(k) || !manifest[k]) continue;
      seen.add(k);
      stack.push(...(manifest[k].imports || []));
    }
    return seen;
  };
  const entry = Object.keys(manifest).find((k) => manifest[k].isEntry);
  const out = {};
  for (const route of Object.keys(CEILING_KB)) {
    const c = closure([entry, route]);
    out[route] = { kb: [...c].reduce((n, k) => n + gz(manifest[k].file), 0) / 1024, chunks: c.size };
  }
  return out;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const dist = resolve(process.argv[2] || 'dist');
  if (!existsSync(join(dist, '.vite', 'manifest.json'))) {
    console.error('❌ bundle budget: dist/.vite/manifest.json missing (build.manifest must be on)');
    process.exit(1);
  }
  const sizes = routeSizes(dist);
  let failed = false;
  for (const [route, { kb, chunks }] of Object.entries(sizes)) {
    const over = kb > CEILING_KB[route];
    failed ||= over;
    const gap = kb > TARGET_KB ? ` (${(kb - TARGET_KB).toFixed(1)} KB above the ${TARGET_KB} KB target)` : '';
    console.log(`${over ? '❌' : '✅'} ${route.replace('src/pages/store/', '')}: ${kb.toFixed(1)} KB gz, ${chunks} chunks, ceiling ${CEILING_KB[route]}${gap}`);
  }
  // the manifest is a build artifact for this check only: never uploaded
  rmSync(join(dist, '.vite'), { recursive: true, force: true });
  if (failed) {
    console.error('❌ bundle budget exceeded: a storefront route got heavier (see docs/PERFORMANCE-BASELINE.md)');
    process.exit(1);
  }
}
