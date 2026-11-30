#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tokensPath = path.resolve(__dirname, '../src/styles/tokens.css');

const cssContent = fs.readFileSync(tokensPath, 'utf8');

// Parse CSS variables from tokens.css
const tokenMap = {};
const varRegex = /--([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
let match;
while ((match = varRegex.exec(cssContent)) !== null) {
  tokenMap[`--${match[1]}`] = match[2].trim();
}

function resolveColor(val) {
  if (!val) return null;
  val = val.trim();
  if (val.startsWith('var(')) {
    const varName = val.slice(4, -1).split(',')[0].trim();
    return resolveColor(tokenMap[varName] || varName);
  }
  return val;
}

function hexToRgb(hex) {
  hex = hex.replace('#', '').trim();
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  const num = parseInt(hex, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function getLuminance({ r, g, b }) {
  const a = [r, g, b].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function getContrast(hex1, hex2) {
  const lum1 = getLuminance(hexToRgb(hex1));
  const lum2 = getLuminance(hexToRgb(hex2));
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

// Required token pairs from Design System
const tokenPairs = [
  { text: '--wex-navy', bg: '--wex-white', name: 'Navy text on White card', minRatio: 4.5 },
  { text: '--wex-navy', bg: '--wex-ice', name: 'Navy text on Ice background', minRatio: 4.5 },
  { text: '--wex-text-secondary', bg: '--wex-white', name: 'Secondary text on White card', minRatio: 4.5 },
  { text: '--wex-text-secondary', bg: '--wex-ice', name: 'Secondary text on Ice background', minRatio: 4.5 },
  { text: '--on-dark', bg: '--wex-navy', name: 'On-dark text on Navy dark card', minRatio: 4.5 },
  { text: '--on-dark-muted', bg: '--wex-navy', name: 'On-dark muted text on Navy dark card', minRatio: 4.5 },
  { text: '--wex-white', bg: '--wex-primary', name: 'White text on primary button', minRatio: 4.5 },
  { text: '--wex-primary', bg: '--wex-white', name: 'Primary text on White background', minRatio: 4.5 },
  { text: '--wex-success', bg: '--wex-white', name: 'Success text on White background', minRatio: 4.5 },
  { text: '--wex-warning', bg: '--wex-white', name: 'Warning text on White background', minRatio: 4.5 },
  { text: '--wex-danger', bg: '--wex-white', name: 'Danger text on White background', minRatio: 4.5 },
];

let failed = false;
console.log('[check-contrast] Verifying design system token contrast ratios...');

for (const pair of tokenPairs) {
  const textVal = resolveColor(tokenMap[pair.text]);
  const bgVal = resolveColor(tokenMap[pair.bg]);

  if (!textVal || !bgVal) {
    console.error(`❌ [check-contrast] Missing token definition: ${pair.text} (${textVal}) or ${pair.bg} (${bgVal})`);
    failed = true;
    continue;
  }

  const ratio = getContrast(textVal, bgVal);
  const pass = ratio >= pair.minRatio;
  const formatted = ratio.toFixed(2);

  if (pass) {
    console.log(`✅ [check-contrast] ${pair.name} (${pair.text} on ${pair.bg}): ${formatted}:1 >= ${pair.minRatio}:1`);
  } else {
    console.error(`❌ [check-contrast] ${pair.name} (${pair.text} on ${pair.bg}): ${formatted}:1 < ${pair.minRatio}:1`);
    failed = true;
  }
}

// Product page CTA (owner 4.7): colours come from the --cta-* variables of ProductDetailPage.module.css,
// light and dark, enabled and disabled. Text must reach 4.5:1 and the two states must differ (>= 1.5:1 between fills).
const pdpCss = fs.readFileSync(path.resolve(__dirname, '../src/pages/store/ProductDetailPage.module.css'), 'utf8');
function ctaVars(selectorRe) {
  const m = pdpCss.match(selectorRe);
  const out = {};
  if (m) for (const v of m[1].matchAll(/--(cta-[a-z-]+)\s*:\s*([^;]+);/g)) out[v[1]] = resolveColor(v[2]);
  return out;
}
const ctaModes = {
  light: ctaVars(/\n\.purchaseBar \{([^}]*)\}/),
  dark: ctaVars(/:global\(\.dark\) \.purchaseBar,[^{]*\{([^}]*)\}/),
};
for (const [mode, v] of Object.entries(ctaModes)) {
  const checks = [
    { name: `CTA enabled text (${mode})`, a: v['cta-ink'], b: v['cta-bg'], min: 4.5 },
    { name: `CTA disabled text (${mode})`, a: v['cta-disabled-ink'], b: v['cta-disabled-bg'], min: 4.5 },
    { name: `CTA enabled vs disabled fill (${mode})`, a: v['cta-bg'], b: v['cta-disabled-bg'], min: 1.5 },
  ];
  for (const c of checks) {
    if (!c.a || !c.b || !/^#/.test(c.a) || !/^#/.test(c.b)) {
      console.error(`❌ [check-contrast] ${c.name}: colour variable missing or not a hex value (${c.a} / ${c.b})`);
      failed = true;
      continue;
    }
    const ratio = getContrast(c.a, c.b);
    if (ratio >= c.min) console.log(`✅ [check-contrast] ${c.name} (${c.a} on ${c.b}): ${ratio.toFixed(2)}:1 >= ${c.min}:1`);
    else { console.error(`❌ [check-contrast] ${c.name} (${c.a} on ${c.b}): ${ratio.toFixed(2)}:1 < ${c.min}:1`); failed = true; }
  }
}

if (failed) {
  console.error('\n❌ [check-contrast] Contrast checks failed!');
  process.exit(1);
} else {
  console.log('✅ [check-contrast] All token contrast ratios pass WCAG AA standards.\n');
  process.exit(0);
}
