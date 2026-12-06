import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { REQUIRED_FEATURES } from './src/admin/requiredFeatures.js';

// Build id for versioned runtime caches in src/sw.js: <package version>-<short commit>.
function resolveBuildId() {
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  let commit = (process.env.GITHUB_SHA || '').slice(0, 7);
  if (!commit) {
    try {
      commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      commit = 'local';
    }
  }
  return `${version}-${commit}`;
}
const BUILD_ID = resolveBuildId();
const BUILD_DATE = new Date().toISOString();

// /admin/version.json: which admin build is live and which API features it needs (compare with GET /api/v1/version).
// Not precached by the service worker (json is outside its glob) and served no-store by the deploy .htaccess.
const adminVersionJson = () => ({
  name: 'wex-admin-version-json',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'admin/version.json',
      source: `${JSON.stringify({ build: BUILD_ID, commit: BUILD_ID.split('-').pop(), built_at: BUILD_DATE, requires: Object.keys(REQUIRED_FEATURES) }, null, 2)}\n`,
    });
  },
});

export default defineConfig({
  define: {
    __WEX_BUILD_ID__: JSON.stringify(BUILD_ID),
    __WEX_BUILD_DATE__: JSON.stringify(BUILD_DATE),
  },
  plugins: [
    react(),
    adminVersionJson(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      devOptions: {
        enabled: process.env.VITE_DEV_SW === '1',
        type: 'module',
      },
      includeAssets: ['favicon.svg', 'favicon.png', 'robots.txt', 'icons/apple-touch-icon.png', 'icons/badge-96.png'],
      // Single manifest: public/manifest.webmanifest (Navy tokens, maskable icon) is linked from index.html.
      // The plugin must not generate its own, which would shadow it in dist.
      manifest: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        // Round C.7: shoppers no longer download every admin page and splash image in the background after the first
        // visit (production precached 209 files, 56 of them admin). Admin chunks load on demand; fonts are cached
        // when first used (runtime route in src/sw.js).
        globIgnores: ['**/assets/Admin*', '**/assets/admin*', 'admin/**', 'splash/**', 'og-share-*'],
      }
    })
  ],
  server: {
    port: 5371,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    // read by scripts/check-bundle-budget.mjs (route JS budget), then deleted from dist
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router-dom/')
          ) {
            return 'vendor-react';
          }
          // lucide icons are NOT forced into one chunk: each route gets only the icons it uses (the shared chunk carried
          // every admin icon into the storefront first load).
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    // 150 test files run in parallel workers on a small machine (and in CI): slow-but-correct tests must not fail on the 5 s default.
    testTimeout: 30000,
    hookTimeout: 30000,
    setupFiles: ['./tests/setup/asyncTimeout.js'],
    // Playwright specs live in e2e/ and run only in the e2e workflow.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  }
});
