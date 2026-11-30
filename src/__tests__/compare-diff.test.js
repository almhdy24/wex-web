import { describe, it, expect } from 'vitest';
import { markDifferences, filterRows, groupRows, cheapestIndex } from '../utils/compareDiff';

describe('compare rows', () => {
  const rows = [
    { key: 'a', label: 'A', group: 'cpu', values: ['i5', 'i5', 'i5'] },
    { key: 'b', label: 'B', group: 'cpu', values: ['8 GB', '16 GB', '8 GB'] },
    { key: 'c', label: 'C', group: 'memory', values: ['256 ', '256', null] },
    { key: 'd', label: 'D', group: 'memory', values: ['x', 'X', ' x'] },
    { key: 'e', label: 'E', group: 'memory', values: ['same', 'same'], different: true },
  ];

  it('flags rows whose values differ, ignoring case and spacing', () => {
    const out = markDifferences(rows);
    expect(out.map((r) => r.different)).toEqual([false, true, true, false, true]);
  });

  it('keeps the API flag when it says different', () => {
    expect(markDifferences(rows)[4].different).toBe(true);
  });

  it('filters to differing rows only', () => {
    const out = filterRows(markDifferences(rows), true);
    expect(out.map((r) => r.key)).toEqual(['b', 'c', 'e']);
    expect(filterRows(rows, false)).toHaveLength(5);
  });

  it('groups in first-seen order, missing group becomes extra', () => {
    const g = groupRows([...rows, { key: 'f', label: 'F', values: ['1'] }]);
    expect(g.map((x) => x.group)).toEqual(['cpu', 'memory', 'extra']);
    expect(g[0].rows).toHaveLength(2);
  });

  it('finds a single cheapest product, none on a tie', () => {
    expect(cheapestIndex([{ price_sdg: 5 }, { price_sdg: 3 }, { price_sdg: 9 }])).toBe(1);
    expect(cheapestIndex([{ price_sdg: 3 }, { price_sdg: 3 }])).toBe(-1);
    expect(cheapestIndex([{ price_sdg: 3 }])).toBe(-1);
  });
});
