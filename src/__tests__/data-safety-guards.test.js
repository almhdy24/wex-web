import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Guards for the claims of docs/DATA-MAP.md and docs/PLAY-CONSOLE-ANSWERS.md (Data safety answers). */
const root = resolve(__dirname, '..', '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

describe('third-party claims match the code', () => {
  it('uses no analytics, ads, tracking or payment SDK on the web', () => {
    const pkg = JSON.parse(read('package.json'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).join(' ');
    expect(deps).not.toMatch(/sentry|analytics|gtag|mixpanel|amplitude|hotjar|segment|clarity|posthog|stripe|paypal|fbq/i);
    expect(read('index.html')).not.toMatch(/googletagmanager|google-analytics|gtag\(|fbq\(|hotjar|clarity\.ms|fonts\.googleapis/i);
  });

  it('uses no analytics or crash SDK in the app (when the app repo is present)', () => {
    const f = resolve(root, '..', 'wex-app', 'pubspec.yaml');
    if (!existsSync(f)) return;
    expect(readFileSync(f, 'utf8')).not.toMatch(/firebase_analytics|firebase_crashlytics|sentry|mixpanel|amplitude|appsflyer|adjust_sdk|google_mobile_ads|facebook_/i);
  });

  it('declares only INTERNET and POST_NOTIFICATIONS in the app manifest (when present)', () => {
    const f = resolve(root, '..', 'wex-app', 'android/app/src/main/AndroidManifest.xml');
    if (!existsSync(f)) return;
    const perms = [...readFileSync(f, 'utf8').matchAll(/<uses-permission(?![^>]*tools:node="remove")[^>]*android:name="([^"]+)"/g)].map((m) => m[1]).sort();
    expect(perms).toEqual(['android.permission.INTERNET', 'android.permission.POST_NOTIFICATIONS']);
  });
});
