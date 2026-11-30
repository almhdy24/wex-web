import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { finalPriceSdg, customerFinalPrice, roundingStepFrom } from '../features/products/finalPrice';
import { validateTrustPoints, trustPointsPayload, parseTrustPoints } from '../features/settings/settingsLogic';
import { mergeApiSettings, EMPTY_FORM } from '../features/settings/formDefaults';
import { serverFieldMessages } from '../hooks/useServerErrors';
import { ApiError } from '../api/client';
import AppBanner from '../components/common/AppBanner';
import TrustPoints, { pickTrustPoints } from '../components/common/TrustPoints';
import Money from '../components/common/Money';

describe('final price preview', () => {
  it('rounds to the nearest step, half up', () => {
    expect(finalPriceSdg(100, 2500, 5000)).toBe(250000);
    expect(finalPriceSdg(101, 2500, 5000)).toBe(255000); // 252500 rounds up
    expect(finalPriceSdg(100, 2501, 5000)).toBe(250000);
    expect(finalPriceSdg(0, 2500, 5000)).toBeNull();
  });
  it('server final wins while the AED price is unchanged', () => {
    const server = { aed: 100, final: 260000 };
    expect(customerFinalPrice({ aed: '100', rate: 2500, step: 5000, server })).toBe(260000);
    expect(customerFinalPrice({ aed: '101', rate: 2500, step: 5000, server })).toBe(255000);
  });
  it('reads the step from either setting name', () => {
    expect(roundingStepFrom({ price_rounding_step: 5000 })).toBe(5000);
    expect(roundingStepFrom({ rounding_step_sdg: 500 })).toBe(500);
    expect(roundingStepFrom({})).toBeNull();
  });
  it('settings form loads the retired key into price_rounding_step', () => {
    expect(mergeApiSettings(EMPTY_FORM, { rounding_step_sdg: 500 }).price_rounding_step).toBe(500);
  });
});

describe('trust points form', () => {
  const row = (title, sub = '') => ({ icon: 'shield-check', title, sub, active: true });
  it('enforces max 3, title 18, sub 30', () => {
    expect(validateTrustPoints([row('عنوان')])).toEqual({});
    expect(validateTrustPoints([row('ا'.repeat(19))])[0].title).toBeTruthy();
    expect(validateTrustPoints([row('عنوان', 'ب'.repeat(31))])[0].sub).toBeTruthy();
    expect(validateTrustPoints([row('أ'), row('ب'), row('ج'), row('د')]).list).toBeTruthy();
    expect(validateTrustPoints([row('')])[0].title).toBeTruthy();
  });
  it('payload and parse', () => {
    expect(trustPointsPayload([row(' عنوان ')]).trust_points[0].title).toBe('عنوان');
    expect(parseTrustPoints(null)).toEqual([]);
  });
  it('storefront strip: hidden without points, capped and filtered', () => {
    expect(pickTrustPoints(undefined)).toEqual([]);
    expect(pickTrustPoints([{ title: 'ا'.repeat(19) }])).toEqual([]);
    expect(pickTrustPoints([{ title: 'أ' }, { title: 'ب' }, { title: 'ج' }, { title: 'د' }])).toHaveLength(3);
    expect(renderToStaticMarkup(<TrustPoints points={[]} />)).toBe('');
    expect(renderToStaticMarkup(<TrustPoints points={[{ title: 'نقطة', sub: 'نص' }]} />)).toContain('نقطة');
  });
});

describe('banned phrase message inline', () => {
  it('maps a 422 field message', () => {
    const e = new ApiError('x', 422, null, null, { code: 'VALIDATION_FAILED', fields: { title: 'هذه العبارة غير مسموحة في النصوص التسويقية: اكتشف' } });
    expect(serverFieldMessages(e).title).toContain('اكتشف');
  });
  it('maps a message-only 422 to the form level; ignores 500', () => {
    const e = new ApiError('هذه العبارة غير مسموحة في النصوص التسويقية: اكتشف', 422);
    expect(serverFieldMessages(e)._form).toContain('اكتشف');
    expect(serverFieldMessages(new ApiError('خطأ', 500))).toEqual({});
  });
});

describe('shared UI', () => {
  it('AppBanner renders only with content', () => {
    expect(renderToStaticMarkup(<MemoryRouter><AppBanner /></MemoryRouter>)).toBe('');
    expect(renderToStaticMarkup(<MemoryRouter><AppBanner>   </AppBanner></MemoryRouter>)).toBe('');
    expect(renderToStaticMarkup(<MemoryRouter><AppBanner>نص</AppBanner></MemoryRouter>)).toContain('نص');
  });
  it('Money keeps the currency after the number', () => {
    const html = renderToStaticMarkup(<Money value={1200} />);
    expect(html.indexOf('1,200')).toBeLessThan(html.indexOf('ج.س'));
  });
});
