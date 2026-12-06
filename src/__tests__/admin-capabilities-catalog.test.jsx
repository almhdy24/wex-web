// @vitest-environment jsdom
// Version guard (GET /version once, one calm line when the live API lacks a needed feature) and the hardware catalog
// (graphics + Windows editions, one canonical entry for every typed spelling).
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';

const client = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api/client', async (orig) => ({ ...(await orig()), api: { get: client.get } }));

import { loadCapabilities, missingFeatures, mismatchLine, canSaveSharedOption, _resetCapabilities, REQUIRED_FEATURES } from '../admin/capabilities';
import BuildInfo from '../admin/BuildInfo';
import { ApiError } from '../api/client';
import { canonicalGraphics, canonicalOs, catalogOptions, normalizeHardwareText, GRAPHICS, OPERATING_SYSTEMS } from '../data/laptopCatalog';
import { buildProductPayload, EMPTY_FORM } from '../pages/admin/productForm/payload';
import { FALLBACK_OPTIONS } from '../data/fallbackOptions';

beforeEach(() => { _resetCapabilities(); client.get.mockReset(); });
afterEach(cleanup);

describe('capabilities', () => {
  it('calls /version once (with a time limit) and caches the answer', async () => {
    client.get.mockResolvedValue({ data: { commit: 'c4044f1', features: Object.keys(REQUIRED_FEATURES), spec_engine: true } });
    const [a, b] = await Promise.all([loadCapabilities(), loadCapabilities()]);
    await loadCapabilities();
    expect(client.get).toHaveBeenCalledTimes(1);
    expect(client.get).toHaveBeenCalledWith('/version', { timeoutMs: 8000 });
    expect(a).toBe(b);
    expect(missingFeatures(a)).toEqual([]);
    expect(mismatchLine(missingFeatures(a))).toBe('');
  });
  it('an API that lacks a key: one line naming the feature and that the API must be updated', async () => {
    client.get.mockResolvedValue({ data: { features: ['version', 'spec_os_editions'], spec_engine: false } });
    const c = await loadCapabilities();
    expect(missingFeatures(c)).toEqual(['spec_option_add']);
    expect(mismatchLine(missingFeatures(c))).toMatch(/الخادم لا يدعم بعد: حفظ الخيارات الجديدة.*تحديث ملفات الـ API/);
  });
  it('a 404 on /version (API older than the guard) lacks every key', async () => {
    client.get.mockRejectedValue(new ApiError('x', 404));
    const c = await loadCapabilities();
    expect(missingFeatures(c)).toEqual(Object.keys(REQUIRED_FEATURES));
  });
  it('offline or 5xx: unknown, no line (a network problem never claims a mismatch)', async () => {
    client.get.mockRejectedValue(new ApiError('x', 0));
    expect(missingFeatures(await loadCapabilities())).toEqual([]);
  });
  it('the shared option list is only written for engine fields with an id on a server that has the route', () => {
    const ok = { known: true, features: new Set(['spec_option_add']), specEngine: true };
    expect(canSaveSharedOption(ok, { id: 12 })).toBe(true);
    expect(canSaveSharedOption(ok, { key: 'os' })).toBe(false); // legacy field: no id (the 404 root cause)
    expect(canSaveSharedOption({ ...ok, specEngine: false }, { id: 12 })).toBe(false);
    expect(canSaveSharedOption({ ...ok, features: new Set() }, { id: 12 })).toBe(false);
  });
  it('More sheet: admin build stamp, API stamp and the mismatch line', async () => {
    client.get.mockResolvedValue({ data: { commit: 'abc1234', built_at: '2026-12-06T10:00:00Z', features: ['version'], spec_engine: false } });
    render(<BuildInfo />);
    await waitFor(() => expect(screen.getByTestId('caps-line').textContent).toMatch(/إصدارات Windows/));
    expect(screen.getByTestId('build-info').textContent).toMatch(/لوحة الإدارة/);
    expect(screen.getByTestId('build-info').textContent).toMatch(/abc1234 · 2026-12-06/);
  });
  it('/admin/version.json is emitted by the build and served no-store', () => {
    const vite = readFileSync(resolve(__dirname, '../../vite.config.js'), 'utf8');
    expect(vite).toMatch(/fileName: 'admin\/version\.json'/);
    expect(vite).toMatch(/requires: Object\.keys\(REQUIRED_FEATURES\)/);
  });
});

describe('catalog and normalization', () => {
  it.each([
    ['Intel(R) Iris(R)Xe Graphics', 'Iris Xe'], ['Intel Iris Xe', 'Iris Xe'], ['iris xe graphics', 'Iris Xe'], ['IRIS XE', 'Iris Xe'],
    ['Intel UHD Graphics 620', 'UHD 620'], ['Intel Iris Plus Graphics', 'Iris Plus'], ['AMD Radeon(TM) Graphics', 'Radeon Graphics'],
    ['Radeon Vega 8', 'Radeon Vega 8'], ['NVIDIA GeForce RTX 3050', 'RTX 3050'], ['gtx 1650', 'GTX 1650'], ['GeForce MX450', 'MX450'],
    ['AMD Radeon RX 6600M', 'RX 6600M'], ['Apple M2 GPU', 'Apple GPU'],
  ])('%s -> %s', (typed, m) => expect(canonicalGraphics(typed)?.m).toBe(m));
  it.each([['Windows 11 Pro', 'win11_pro'], ['windows 11 home', 'win11_home'], ['Win 10 Pro', 'win10_pro'], ['Microsoft Windows 10 Home', 'win10_home'], ['Windows 11', 'win11']])(
    '%s -> %s', (typed, v) => expect(canonicalOs(typed)?.value).toBe(v),
  );
  it('unknown text is not forced into a wrong entry', () => {
    expect(canonicalGraphics('Matrox G200')).toBeNull();
    expect(canonicalOs('ChromeOS')).toBeNull();
    expect(normalizeHardwareText('Intel(R) Iris(R)Xe Graphics')).toBe('intel iris xe graphics');
  });
  it('covers integrated and discrete families, filtered by the chosen graphics kind', () => {
    const labels = GRAPHICS.map((g) => g.label).join('|');
    ['Intel UHD', 'Iris Xe', 'Iris Plus', 'Radeon Graphics', 'Vega', 'Apple GPU', 'GeForce MX', 'GeForce GTX', 'GeForce RTX', 'Radeon RX'].forEach((x) => expect(labels).toContain(x));
    expect(catalogOptions('gpu', { gpu_kind: 'integrated' }).every((o) => GRAPHICS.find((g) => g.m === o.value).kind === 'integrated')).toBe(true);
    expect(catalogOptions('gpu', {}).length).toBe(GRAPHICS.length);
  });
  it('Windows editions: same values as the API seed and the built-in fallback list', () => {
    expect(OPERATING_SYSTEMS.map((o) => o.label)).toEqual(expect.arrayContaining(['Windows 11 Home', 'Windows 11 Pro', 'Windows 10 Home', 'Windows 10 Pro']));
    const fb = FALLBACK_OPTIONS.laptop.os.options.map((o) => o.value);
    OPERATING_SYSTEMS.forEach((o) => expect(fb).toContain(o.value));
  });
  it('a typed graphics name is saved in the catalog spelling', () => {
    const fields = [{ key: 'gpu_kind', type: 'select', options: [{ value: 'integrated' }] }, { key: 'gpu_model', type: 'text' }];
    const body = buildProductPayload({ ...EMPTY_FORM, type: 'laptop', name: 'HP', specs: { gpu_kind: 'integrated', gpu_model: 'Intel(R) Iris(R)Xe Graphics' } }, { fields, status: 'draft' });
    expect(body.spec_data.gpu_model).toBe('Iris Xe');
  });
  it('long LTR values in the RTL form start at their beginning (dir=auto, plaintext bidi)', () => {
    const read = (p) => readFileSync(resolve(__dirname, '..', p), 'utf8');
    expect(read('components/admin/InlineAddOption.jsx')).toMatch(/<input\s+autoFocus\s+dir="auto"/);
    expect(read('components/admin/Picker.jsx')).toMatch(/className=\{styles\.otherInput\}\s*dir="auto"/);
    expect(read('components/admin/Choice.module.css')).toMatch(/\.inlineAdd input \{[^}]*unicode-bidi: plaintext/);
    expect(read('components/admin/Picker.module.css')).toMatch(/\.otherInput \{[^}]*unicode-bidi: plaintext/);
  });
});
