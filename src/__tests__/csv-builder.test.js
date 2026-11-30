import { describe, it, expect } from 'vitest';
import { csvCell, buildCsv, capRows, EXPORT_ROW_LIMIT } from '../utils/csv';

describe('csvCell', () => {
  it('guards formula starts', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('+249912345678')).toBe("'+249912345678");
    expect(csvCell('-1+1')).toBe("'-1+1");
    expect(csvCell('@cmd')).toBe("'@cmd");
    expect(csvCell('\tx')).toBe("'\tx");
  });
  it('keeps real numbers and empty values', () => {
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(NaN)).toBe('');
  });
  it('quotes and escapes', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell(' pad ')).toBe('" pad "');
  });
  it('passes Arabic untouched', () => {
    expect(csvCell('محمد أحمد')).toBe('محمد أحمد');
    expect(csvCell('في انتظار التحويل البنكي')).toBe('في انتظار التحويل البنكي');
  });
  it('guards then quotes when both apply', () => {
    expect(csvCell('=A1,B1')).toBe('"\'=A1,B1"');
  });
});

describe('buildCsv', () => {
  it('writes BOM, header and CRLF rows', () => {
    const out = buildCsv([{ header: 'الاسم', value: (r) => r.n }, { header: 'الهاتف', value: (r) => r.p }], [{ n: 'سارة', p: '+249912' }]);
    expect(out.charCodeAt(0)).toBe(0xfeff);
    expect(out.slice(1)).toBe("الاسم,الهاتف\r\nسارة,'+249912\r\n");
  });
  it('handles no rows', () => {
    expect(buildCsv([{ header: 'a', value: () => 1 }], [])).toBe('﻿a\r\n');
  });
});

describe('capRows', () => {
  it('limits to 2000 and reports truncation', () => {
    const rows = Array.from({ length: 2500 }, (_, i) => i);
    const r = capRows(rows);
    expect(r.rows).toHaveLength(EXPORT_ROW_LIMIT);
    expect(r.truncated).toBe(true);
    expect(capRows([1, 2]).truncated).toBe(false);
  });
});

import { collectPages, requestsNeeded } from '../features/export/exportLogic';

describe('collectPages', () => {
  const mk = (pages) => async (p) => ({ rows: pages[p - 1] || [], hasMore: p < pages.length });
  it('collects until the last page', async () => {
    const r = await collectPages({ fetchPage: mk([[1, 2], [3, 4], [5]]), startPage: 2, initialRows: [1, 2] });
    expect(r.rows).toEqual([1, 2, 3, 4, 5]);
    expect(r.truncated).toBe(false);
  });
  it('stops at the limit and reports truncation', async () => {
    const big = Array.from({ length: 50 }, (_, i) => i);
    const r = await collectPages({ fetchPage: async () => ({ rows: big, hasMore: true }), startPage: 1, limit: 120 });
    expect(r.rows).toHaveLength(120);
    expect(r.truncated).toBe(true);
  });
  it('honours abort', async () => {
    const ctl = new AbortController();
    let calls = 0;
    const r = await collectPages({ fetchPage: async () => { calls += 1; ctl.abort(); return { rows: [1], hasMore: true }; }, startPage: 1, signal: ctl.signal });
    expect(r.aborted).toBe(true);
    expect(calls).toBe(1);
  });
  it('counts requests', () => {
    expect(requestsNeeded(50, 2000, 50)).toBe(39);
    expect(requestsNeeded(2000, 2000, 50)).toBe(0);
  });
});

describe('collectPages overlap (A16)', () => {
  it('never repeats rows even when pages overlap or the seed overlaps page 1', async () => {
    const pages = [[{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }], [{ id: 4 }]];
    const r = await collectPages({ fetchPage: async (p) => ({ rows: pages[p - 1], hasMore: p < 3 }), startPage: 1, initialRows: [{ id: 1 }], keyOf: (x) => x.id });
    expect(r.rows.map((x) => x.id)).toEqual([1, 2, 3, 4]);
  });
  it('estimate counts all requests from page 1', () => {
    expect(requestsNeeded(0, 200, 50)).toBe(4);
  });
});

describe('csv hardening (A17)', () => {
  it('leading blanks cannot hide a formula', () => {
    expect(csvCell(' =1+1')).toMatch(/^"?'/);
    expect(csvCell('\u00a0@x')).toMatch(/'/);
  });
  it('phone columns keep the leading zero as text', () => {
    expect(csvCell('0912345678', { text: true })).toBe('"=""0912345678"""');
    expect(csvCell('+249912345678', { text: true })).toBe('"=""+249912345678"""');
    expect(csvCell('=cmd', { text: true })).toBe("'=cmd");
  });
});
