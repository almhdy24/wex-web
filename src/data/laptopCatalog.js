// Small catalog of common laptop processors, graphics (integrated and dedicated) and Windows editions: ONE place to edit.
// Processor: m = value stored in the product (short model), label = what the picker shows, brand/family use the option
// values of the spec schema (cpu_brand: intel|amd|apple, cpu_family: i3|i5|i7|i9|ryzen3|ryzen5|ryzen7|m1|m2|m3...),
// gen = Intel generation (the schema's cpu_gen), cores / ghz = cores and base speed (null when it does not apply).
// Anything missing here is typed as free text through the picker's "other" entry, so the list never has to be complete.

const I = (family, m, gen, cores, ghz) => ({ m, label: `Core ${family}-${m}`, brand: 'intel', family, gen, cores, ghz });
const R = (n, m, cores, ghz) => ({ m, label: `Ryzen ${n} ${m}`, brand: 'amd', family: `ryzen${n}`, gen: null, cores, ghz });
const A = (n, cores) => ({ m: `M${n}`, label: `Apple M${n}`, brand: 'apple', family: `m${n}`, gen: null, cores, ghz: null });

export const PROCESSORS = [
  I('i5', '4300U', 4, 2, 1.9), I('i7', '4600U', 4, 2, 2.1), I('i5', '5200U', 5, 2, 2.2),
  I('i5', '6200U', 6, 2, 2.3), I('i5', '6300U', 6, 2, 2.4), I('i7', '6500U', 6, 2, 2.5),
  I('i5', '7200U', 7, 2, 2.5), I('i5', '7300U', 7, 2, 2.6), I('i7', '7500U', 7, 2, 2.7),
  I('i3', '8130U', 8, 2, 2.2), I('i5', '8250U', 8, 4, 1.6), I('i5', '8265U', 8, 4, 1.6), I('i5', '8350U', 8, 4, 1.7),
  I('i7', '8550U', 8, 4, 1.8), I('i7', '8565U', 8, 4, 1.8), I('i7', '8650U', 8, 4, 1.9),
  I('i3', '1005G1', 10, 2, 1.2), I('i5', '1035G1', 10, 4, 1.0), I('i7', '1065G7', 10, 4, 1.3),
  I('i5', '10210U', 10, 4, 1.6), I('i7', '10510U', 10, 4, 1.8), I('i5', '10300H', 10, 4, 2.5), I('i7', '10750H', 10, 6, 2.6),
  I('i3', '1115G4', 11, 2, 3.0), I('i5', '1135G7', 11, 4, 2.4), I('i7', '1165G7', 11, 4, 2.8),
  I('i5', '11400H', 11, 6, 2.7), I('i7', '11800H', 11, 8, 2.3),
  I('i5', '1235U', 12, 10, 1.3), I('i7', '1255U', 12, 10, 1.7), I('i5', '12500H', 12, 12, 2.5), I('i7', '12700H', 12, 14, 2.3),
  I('i5', '1335U', 13, 10, 1.3), I('i7', '1355U', 13, 10, 1.7), I('i5', '13500H', 13, 12, 2.6), I('i7', '13700H', 13, 14, 2.4),
  R(3, '3200U', 2, 2.6), R(5, '3500U', 4, 2.1), R(7, '3700U', 4, 2.3), R(5, '4500U', 6, 2.3), R(7, '4700U', 8, 2.0),
  R(5, '5500U', 6, 2.1), R(7, '5700U', 8, 1.8), R(5, '5600H', 6, 3.3), R(7, '5800H', 8, 3.2),
  R(5, '7530U', 6, 2.0), R(7, '7730U', 8, 2.0),
  A(1, 8), A(2, 8), A(3, 8),
];

// m = stored model, vram = video memory in GB (null when shared/it varies), kind = integrated | dedicated (the schema's
// gpu_kind values). `alias` = extra typed spellings that mean the same card (matched after normalizeHardwareText).
const G = (m, label, vram, kind = 'dedicated', alias = []) => ({ m, label, vram, kind, alias });
export const GRAPHICS = [
  // integrated
  G('UHD 620', 'Intel UHD Graphics 620', null, 'integrated', ['uhd graphics 620', 'intel uhd 620']),
  G('UHD', 'Intel UHD Graphics', null, 'integrated', ['uhd graphics', 'intel uhd']),
  G('HD 620', 'Intel HD Graphics 620', null, 'integrated', ['hd graphics 620']),
  G('Iris Xe', 'Intel Iris Xe Graphics', null, 'integrated', ['iris xe graphics', 'intel iris xe', 'irisxe', 'iris xe']),
  G('Iris Plus', 'Intel Iris Plus Graphics', null, 'integrated', ['iris plus graphics', 'intel iris plus']),
  G('Arc', 'Intel Arc Graphics', null, 'integrated', ['intel arc graphics', 'arc graphics']),
  G('Radeon Graphics', 'AMD Radeon Graphics', null, 'integrated', ['amd radeon graphics', 'radeon graphics']),
  G('Radeon Vega 8', 'AMD Radeon Vega 8', null, 'integrated', ['vega 8', 'radeon vega 8 graphics']),
  G('Radeon Vega', 'AMD Radeon Vega Graphics', null, 'integrated', ['vega graphics', 'radeon vega graphics', 'amd vega']),
  G('Apple GPU', 'Apple GPU (M series)', null, 'integrated', ['apple gpu', 'apple m1 gpu', 'apple m2 gpu', 'apple m3 gpu', 'apple graphics']),
  // NVIDIA GeForce
  G('MX130', 'GeForce MX130', 2), G('MX150', 'GeForce MX150', 2), G('MX250', 'GeForce MX250', 2), G('MX330', 'GeForce MX330', 2),
  G('MX350', 'GeForce MX350', 2), G('MX450', 'GeForce MX450', 2), G('MX550', 'GeForce MX550', 2),
  G('GTX 1050', 'GeForce GTX 1050', 2), G('GTX 1050 Ti', 'GeForce GTX 1050 Ti', 4), G('GTX 1060', 'GeForce GTX 1060', 6),
  G('GTX 1650', 'GeForce GTX 1650', 4), G('GTX 1650 Ti', 'GeForce GTX 1650 Ti', 4), G('GTX 1660 Ti', 'GeForce GTX 1660 Ti', 6),
  G('RTX 2050', 'GeForce RTX 2050', 4), G('RTX 2060', 'GeForce RTX 2060', 6), G('RTX 2070', 'GeForce RTX 2070', 8),
  G('RTX 3050', 'GeForce RTX 3050', 4), G('RTX 3050 Ti', 'GeForce RTX 3050 Ti', 4), G('RTX 3060', 'GeForce RTX 3060', 6),
  G('RTX 3070', 'GeForce RTX 3070', 8), G('RTX 4050', 'GeForce RTX 4050', 6), G('RTX 4060', 'GeForce RTX 4060', 8),
  G('RTX 4070', 'GeForce RTX 4070', 8),
  // AMD Radeon RX (mobile)
  G('RX 5500M', 'Radeon RX 5500M', 4), G('RX 5600M', 'Radeon RX 5600M', 6), G('RX 6500M', 'Radeon RX 6500M', 4),
  G('RX 6600M', 'Radeon RX 6600M', 8), G('RX 6700M', 'Radeon RX 6700M', 10), G('RX 7600S', 'Radeon RX 7600S', 8),
];

// Operating systems: value = the schema's os option value, base = the older plain value a server without the editions
// accepts (used only while the API has not been updated). Same list as wex-api SpecSeedData::OS_OPTIONS.
export const OPERATING_SYSTEMS = [
  { value: 'win11', label: 'Windows 11', alias: ['win 11', 'windows11'] },
  { value: 'win11_home', label: 'Windows 11 Home', base: 'win11', alias: ['win 11 home', 'windows 11 home edition'] },
  { value: 'win11_pro', label: 'Windows 11 Pro', base: 'win11', alias: ['win 11 pro', 'windows 11 professional', 'win11 pro'] },
  { value: 'win10', label: 'Windows 10', alias: ['win 10', 'windows10'] },
  { value: 'win10_home', label: 'Windows 10 Home', base: 'win10', alias: ['win 10 home', 'windows 10 home edition'] },
  { value: 'win10_pro', label: 'Windows 10 Pro', base: 'win10', alias: ['win 10 pro', 'windows 10 professional', 'win10 pro'] },
  { value: 'macos', label: 'macOS', alias: ['mac os', 'mac', 'osx', 'os x'] },
  { value: 'linux', label: 'Linux', alias: ['ubuntu'] },
];

/**
 * Typed hardware text -> comparable key: lower case, (R)/(TM)/®/™ removed, "Xe" glued to the word before it split,
 * punctuation to spaces, single spaces. "Intel(R) Iris(R)Xe Graphics" -> "intel iris xe graphics".
 */
export function normalizeHardwareText(text) {
  return String(text || '')
    .replace(/\((r|tm|c)\)|[®™©]/gi, ' ')
    .replace(/([a-z])(xe)\b/gi, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z0-9.+\u0600-\u06ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STRIP = /^(intel|amd|nvidia|microsoft|apple) /;
const keysOf = (label, m, alias = []) => {
  const out = new Set();
  [label, m, ...alias].forEach((x) => {
    const k = normalizeHardwareText(x);
    if (!k) return;
    out.add(k);
    out.add(k.replace(STRIP, ''));
    out.add(k.replace(/ graphics$/, ''));
    out.add(k.replace(STRIP, '').replace(/ graphics$/, ''));
    out.add(k.replace(/^geforce /, '').replace(/^radeon (rx )/, '$1'));
  });
  return out;
};
const GPU_INDEX = new Map();
GRAPHICS.forEach((g) => keysOf(g.label, g.m, g.alias).forEach((k) => { if (!GPU_INDEX.has(k)) GPU_INDEX.set(k, g); }));
const OS_INDEX = new Map();
OPERATING_SYSTEMS.forEach((o) => keysOf(o.label, o.value, o.alias).forEach((k) => { if (!OS_INDEX.has(k)) OS_INDEX.set(k, o); }));

/** The catalog graphics entry a typed name means ("iris xe graphics", "Intel(R) Iris(R)Xe Graphics" -> Iris Xe), or null. */
export function canonicalGraphics(text) {
  const k = normalizeHardwareText(text);
  if (!k) return null;
  return GPU_INDEX.get(k) || GPU_INDEX.get(k.replace(STRIP, '')) || GPU_INDEX.get(k.replace(STRIP, '').replace(/ graphics$/, '')) || null;
}

/** The operating system a typed name means ("windows 11 pro", "Win 11 Pro" -> win11_pro), or null. */
export function canonicalOs(text) {
  const k = normalizeHardwareText(text);
  if (!k) return null;
  return OS_INDEX.get(k) || OS_INDEX.get(k.replace(STRIP, '')) || null;
}

/** Canonical {value,label} for a typed custom option of field `key`, or null when the catalog does not know it. */
export function canonicalOption(key, text) {
  if (key === 'os') { const o = canonicalOs(text); return o ? { value: o.value, label: o.label, base: o.base || null } : null; }
  if (/^gpu/.test(key)) { const g = canonicalGraphics(text); return g ? { value: g.m, label: g.label, base: null } : null; }
  return null;
}

/** Catalog the model field `key` is picked from, or null. */
export const CATALOG_KEYS = { cpu_model: 'cpu', gpu_model: 'gpu' };

/** Picker options for the processor or graphics field, narrowed by the already chosen family/brand (never to nothing). */
export function catalogOptions(kind, specs = {}) {
  if (kind === 'gpu') {
    const kindOf = specs.gpu_kind === 'integrated' || specs.gpu_kind === 'dedicated' ? specs.gpu_kind : '';
    return GRAPHICS.filter((g) => !kindOf || g.kind === kindOf).map((g) => ({ value: g.m, label: g.label }));
  }
  const fam = specs.cpu_family && PROCESSORS.some((p) => p.family === specs.cpu_family) ? specs.cpu_family : '';
  const brand = !fam && specs.cpu_brand ? specs.cpu_brand : '';
  const narrowed = PROCESSORS.filter((p) => (fam ? p.family === fam : brand ? p.brand === brand : true));
  return (narrowed.length ? narrowed : PROCESSORS).map((p) => ({ value: p.m, label: p.label }));
}

const hasOption = (f, v) => !f.options?.length || f.options.some((o) => String(o.value) === String(v));

/**
 * Values the catalog knows for a picked processor/graphics model, limited to keys the current schema has (and, for
 * choice fields, to values it offers). A model the catalog does not know returns {} (the person keeps typing).
 */
export function catalogPatch(kind, model, fields = []) {
  const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
  const put = (out, key, v) => { if (v != null && byKey[key] && hasOption(byKey[key], v)) out[key] = byKey[key].type === 'number' ? Number(v) : String(v); };
  const out = {};
  if (kind === 'gpu') {
    const g = GRAPHICS.find((x) => x.m === model);
    if (g) put(out, 'gpu_vram_gb', g.vram);
    return out;
  }
  const p = PROCESSORS.find((x) => x.m === model);
  if (!p) return out;
  put(out, 'cpu_brand', p.brand);
  put(out, 'cpu_family', p.family);
  put(out, 'cpu_gen', p.gen);
  put(out, 'cpu_cores', p.cores);
  put(out, 'cpu_base_ghz', p.ghz);
  return out;
}

/** "8 cores · 1.7 GHz" style summary of a picked processor, or ''. */
export function catalogSummary(kind, model) {
  if (kind === 'gpu') { const g = GRAPHICS.find((x) => x.m === model); return g?.vram ? `${g.vram} GB` : ''; }
  const p = PROCESSORS.find((x) => x.m === model);
  if (!p) return '';
  return [p.cores ? `${p.cores} أنوية` : '', p.ghz ? `${p.ghz} GHz` : ''].filter(Boolean).join(' · ');
}
