// Small catalog of common laptop processors and graphics cards: ONE place to edit.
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

// m = stored model, vram = video memory in GB (null when it varies).
export const GRAPHICS = [
  { m: 'MX150', label: 'GeForce MX150', vram: 2 }, { m: 'MX250', label: 'GeForce MX250', vram: 2 }, { m: 'MX330', label: 'GeForce MX330', vram: 2 },
  { m: 'GTX 1050', label: 'GeForce GTX 1050', vram: 2 }, { m: 'GTX 1050 Ti', label: 'GeForce GTX 1050 Ti', vram: 4 },
  { m: 'GTX 1650', label: 'GeForce GTX 1650', vram: 4 }, { m: 'GTX 1660 Ti', label: 'GeForce GTX 1660 Ti', vram: 6 },
  { m: 'RTX 2060', label: 'GeForce RTX 2060', vram: 6 }, { m: 'RTX 3050', label: 'GeForce RTX 3050', vram: 4 },
  { m: 'RTX 3050 Ti', label: 'GeForce RTX 3050 Ti', vram: 4 }, { m: 'RTX 3060', label: 'GeForce RTX 3060', vram: 6 },
  { m: 'RTX 4050', label: 'GeForce RTX 4050', vram: 6 }, { m: 'RTX 4060', label: 'GeForce RTX 4060', vram: 8 },
  { m: 'RX 5500M', label: 'Radeon RX 5500M', vram: 4 }, { m: 'RX 6600M', label: 'Radeon RX 6600M', vram: 8 },
];

/** Catalog the model field `key` is picked from, or null. */
export const CATALOG_KEYS = { cpu_model: 'cpu', gpu_model: 'gpu' };

/** Picker options for the processor or graphics field, narrowed by the already chosen family/brand (never to nothing). */
export function catalogOptions(kind, specs = {}) {
  if (kind === 'gpu') return GRAPHICS.map((g) => ({ value: g.m, label: g.label }));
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
