import { describe, it, expect, vi } from 'vitest';
import { undoStore, runSequential } from '../features/undo/undoStore';

describe('undo store (A27)', () => {
  it('keeps one entry per key so a stale restore cannot linger', () => {
    undoStore.clear();
    undoStore.push({ key: 'price:1', label: 'a', run: vi.fn() });
    undoStore.push({ key: 'price:1', label: 'b', run: vi.fn() });
    undoStore.push({ key: 'price:2', label: 'c', run: vi.fn() });
    expect(undoStore.list().map((e) => e.label)).toEqual(['b', 'c']);
  });
  it('caps the stack and clears on logout', () => {
    undoStore.clear();
    for (let i = 0; i < 9; i += 1) undoStore.push({ label: String(i), run: vi.fn() });
    expect(undoStore.list()).toHaveLength(5);
    undoStore.clear();
    expect(undoStore.list()).toHaveLength(0);
  });
  it('notifies subscribers', () => {
    undoStore.clear();
    const fn = vi.fn();
    const off = undoStore.subscribe(fn);
    undoStore.push({ label: 'x', run: vi.fn() });
    expect(fn).toHaveBeenCalled();
    off();
  });
  it('runSequential reports per-item results in order', async () => {
    const order = [];
    const r = await runSequential([1, 2, 3], async (i) => { order.push(i); if (i === 2) throw new Error('x'); });
    expect(order).toEqual([1, 2, 3]);
    expect(r.ok).toEqual([1, 3]);
    expect(r.failed.map((f) => f.item)).toEqual([2]);
  });
});
