// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useCursorList, dedupe } from '../hooks/useCursorList';

const page = (ids, next, total = 5) => ({ items: ids.map((id) => ({ id })), nextCursor: next, hasMore: Boolean(next), total });

describe('useCursorList', () => {
  it('loads the first page then appends on loadMore', async () => {
    const fetchPage = vi.fn(async (cursor) => (cursor ? page([3, 4], null) : page([1, 2], 'c1')));
    const { result } = renderHook(() => useCursorList(fetchPage, 'k'));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items.map((i) => i.id)).toEqual([1, 2]);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.total).toBe(5);
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(result.current.items.map((i) => i.id)).toEqual([1, 2, 3, 4]);
    expect(result.current.hasMore).toBe(false);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('ignores a second loadMore while one is running', async () => {
    let release;
    const fetchPage = vi.fn((cursor) => (cursor
      ? new Promise((res) => { release = () => res(page([3], null)); })
      : Promise.resolve(page([1, 2], 'c1'))));
    const { result } = renderHook(() => useCursorList(fetchPage, 'k'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => { result.current.loadMore(); result.current.loadMore(); });
    expect(fetchPage).toHaveBeenCalledTimes(2);
    await act(async () => release());
    await waitFor(() => expect(result.current.items).toHaveLength(3));
  });

  it('resets and refetches when the key changes, dropping stale pages', async () => {
    const fetchPage = vi.fn(async (_c, _s) => page([1], null));
    const { result, rerender } = renderHook(({ k }) => useCursorList(fetchPage, k), { initialProps: { k: 'a' } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ k: 'b' });
    expect(result.current.loading).toBe(true);
    expect(result.current.items).toEqual([]);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('keeps shown items when a later page fails and can retry', async () => {
    let fail = true;
    const fetchPage = vi.fn(async (cursor) => {
      if (!cursor) return page([1], 'c1');
      if (fail) throw new Error('x');
      return page([2], null);
    });
    const { result } = renderHook(() => useCursorList(fetchPage, 'k'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.loadMoreError).toBeTruthy());
    expect(result.current.items).toHaveLength(1);
    fail = false;
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.loadMoreError).toBeNull();
  });

  it('reports a first page failure and retries it', async () => {
    let fail = true;
    const fetchPage = vi.fn(async () => { if (fail) throw new Error('x'); return page([1], null); });
    const { result } = renderHook(() => useCursorList(fetchPage, 'k'));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    fail = false;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.error).toBeNull();
  });

  it('dedupes by id', () => {
    expect(dedupe([{ id: 1 }, { id: 1 }, { id: 2 }])).toHaveLength(2);
  });
});
