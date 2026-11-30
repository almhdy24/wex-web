// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useCursorList } from '../hooks/useCursorList';
import { createIdempotencySession } from '../utils/idempotency';
import { planWishlistMerge, mergeSummary } from '../utils/wishlistMerge';
import { publicDeletionErrorMessage } from '../utils/deletionFlow';

const counter = () => { let n = 0; return () => `key${++n}abcdefgh`; };
const page = (ids, next) => ({ items: ids.map((id) => ({ id })), nextCursor: next, hasMore: Boolean(next), total: 9 });

describe('R2 idempotency after an ambiguous failure', () => {
  it('keeps the key after a network/5xx failure even when the payload changes', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ n: 1 }, 'c');
    s.reportError({ status: 0 }, 'c');
    const b = s.begin({ n: 2 }, 'c');
    expect(b.key).toBe(a.key);
    expect(b.ambiguous).toBe(true);
    s.reportError({ status: 503 }, 'c');
    expect(s.begin({ n: 3 }, 'c').key).toBe(a.key);
  });
  it('rotates after a definitive 4xx', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ n: 1 }, 'c');
    s.reportError({ status: 422, code: 'VALIDATION_FAILED' }, 'c');
    const b = s.begin({ n: 2 }, 'c');
    expect(b.key).not.toBe(a.key);
    expect(b.ambiguous).toBe(false);
  });
});

describe('R3 session reset', () => {
  it('reset() clears a blocked cart and the key (sign-out, user switch)', () => {
    const s = createIdempotencySession(counter());
    const a = s.begin({ n: 1 }, 'c');
    s.reportError({ code: 'IDEMPOTENCY_KEY_REUSED' }, 'c');
    expect(s.begin({ n: 1 }, 'c').blocked).toBe(true);
    s.reset();
    const b = s.begin({ n: 1 }, 'c');
    expect(b.blocked).toBe(false);
    expect(b.key).not.toBe(a.key);
  });
});

describe('R10 public deletion errors do not leak', () => {
  it('uses fixed text for 4xx and server text only for 429/5xx', () => {
    const leak = { status: 422, message: 'لا يوجد حساب بهذا البريد', fields: { email: 'لا يوجد حساب بهذا البريد' } };
    const m = publicDeletionErrorMessage(leak, 'email');
    expect(m).not.toMatch(/لا يوجد حساب/);
    expect(publicDeletionErrorMessage({ status: 422, fields: { code: 'x' } }, 'code')).toBe(publicDeletionErrorMessage({ status: 404 }, 'code'));
    expect(publicDeletionErrorMessage({ status: 429, message: 'محاولات كثيرة', code: 'RATE_LIMITED' }, 'code')).toMatch(/محاولات|الحد/);
  });
});

describe('R14 wishlist merge', () => {
  it('server items first, reports what remains', () => {
    const guest = Array.from({ length: 40 }, (_, i) => ({ id: 100 + i }));
    const r = planWishlistMerge([{ id: 1 }], guest);
    expect(r.merged[0].id).toBe(1);
    expect(r.toAdd).toHaveLength(30);
    expect(r.remaining).toBe(10);
  });
  it('summary names both numbers', () => {
    expect(mergeSummary({ added: 30, remaining: 10 })).toBe('تمت إضافة 30، تبقّى 10');
    expect(mergeSummary({ added: 3, remaining: 0 })).toBe('تمت إضافة 3 إلى المفضلة');
  });
});

describe('R15 cursor list', () => {
  it('an invalid cursor retry restarts from the first page instead of replaying it', async () => {
    const calls = [];
    const fetchPage = vi.fn(async (cursor) => {
      calls.push(cursor);
      if (cursor === 'bad') throw Object.assign(new Error('x'), { status: 400, code: 'BAD_REQUEST' });
      return cursor ? page([3], null) : page([1, 2], 'bad');
    });
    const { result } = renderHook(() => useCursorList(fetchPage, 'k'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.loadMoreError).toBeTruthy());
    act(() => result.current.loadMore());
    await waitFor(() => expect(calls.filter((c) => c === null).length).toBe(2));
    expect(calls.filter((c) => c === 'bad')).toHaveLength(1);
  });
  it('a seeded first page survives StrictMode: no refetch, loadMore works', async () => {
    const fetchPage = vi.fn(async (cursor) => page([3], null, cursor));
    const wrapper = ({ children }) => <React.StrictMode>{children}</React.StrictMode>;
    const { result } = renderHook(() => useCursorList(fetchPage, 'k', { initial: page([1, 2], 'c1') }), { wrapper });
    expect(fetchPage).not.toHaveBeenCalledWith(null, expect.anything());
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual([1, 2, 3]));
  });
});

import { normalizeDeletionCode } from '../utils/deletionFlow';
describe('R13 digits', () => {
  it('maps Persian digits too', () => {
    expect(normalizeDeletionCode('۱۲۳٤٥٦')).toBe('123456');
  });
});
