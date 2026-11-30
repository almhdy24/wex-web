import { describe, it, expect } from 'vitest';
import { validateBroadcast } from '../features/email/pushComposer';

describe('validateBroadcast', () => {
  it('accepts a normal message and an empty link', () => {
    expect(validateBroadcast({ title: 'وصلت شحنة', body: 'أجهزة جديدة', link: '' })).toEqual({});
    expect(validateBroadcast({ title: 'a', body: 'b', link: '/products' })).toEqual({});
  });
  it('rejects empty, too long and external links', () => {
    expect(validateBroadcast({ title: ' ', body: 'x' }).title).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: '' }).body).toBeTruthy();
    expect(validateBroadcast({ title: 'x'.repeat(121), body: 'x' }).title).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x'.repeat(501) }).body).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x', link: 'https://evil.example' }).link).toBeTruthy();
    expect(validateBroadcast({ title: 'x', body: 'x', link: '//evil.example' }).link).toBeTruthy();
  });
});
