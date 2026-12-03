/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';

vi.mock('../api/promotions', () => ({
  promotionsApi: { list: vi.fn(), track: vi.fn() },
  promoHref: () => '/x',
}));
import { promotionsApi } from '../api/promotions';
import { PromoCarousel } from '../components/promo/PromoCarousel';
import PromoBanner from '../components/promo/PromoBanner';
import PromoPreview from '../pages/admin/promotions/PromoPreview';
import { GAP, AUTOPLAY_MS, trackWidth, slideWidth } from '../components/promo/bannerLayout';

const mk = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `عرض ${i + 1}`, layout: 'text', theme: 'ink', ...extra }));

function setViewport(w, { reduced = false } = {}) {
  window.innerWidth = w;
  window.matchMedia = vi.fn((q) => ({
    matches: /prefers-reduced-motion/.test(q) ? reduced : /min-width:\s*768px/.test(q) ? w >= 768 : false,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
}

/** Mount with n banners at viewport w; the track reports RTL scroll positions like Chrome (0, -step, ...). */
async function mount(n, w = 360, items = mk(n)) {
  promotionsApi.list.mockResolvedValue(items);
  document.documentElement.dir = 'rtl';
  vi.useFakeTimers(); // before render so the autoplay interval is a fake one
  const view = render(<PromoCarousel placement="home_hero" />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); }); // flush the mocked list() promise
  screen.getByLabelText('العروض');
  const track = view.container.querySelector('[class*="track"]');
  const sw = slideWidth(trackWidth(w), n);
  Array.from(track.children).forEach((s) => { s.getBoundingClientRect = () => ({ width: sw, height: 0, left: 0, right: sw, top: 0, bottom: 0 }); });
  track.scrollTo = vi.fn();
  let left = 0;
  Object.defineProperty(track, 'scrollLeft', { get: () => left, set: (v) => { left = v; }, configurable: true });
  const scrollTo = (i) => { left = -i * (sw + GAP); fireEvent.scroll(track); };
  return { ...view, track, sw, scrollTo };
}

beforeEach(() => {
  vi.useRealTimers();
  setViewport(360);
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  delete navigator.connection;
  vi.clearAllMocks();
});
afterEach(() => { cleanup(); vi.useRealTimers(); document.documentElement.dir = ''; });

const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe.each([320, 360, 412])('PromoCarousel at %ipx', (w) => {
  beforeEach(() => setViewport(w));

  it('one banner: single track, no dots, no autoplay', async () => {
    const { track } = await mount(1, w);
    expect(track.className).toMatch(/single/);
    expect(document.querySelectorAll('[class*="dot"]').length).toBe(0);
    await tick(AUTOPLAY_MS * 3);
    expect(track.scrollTo).not.toHaveBeenCalled();
  });

  it('two banners: dots follow DOM order (first dot = first banner, active is long) and swipe index', async () => {
    const { container, scrollTo } = await mount(2, w);
    const dots = () => Array.from(container.querySelectorAll('[class*="dot"]')).filter((d) => d.tagName === 'SPAN');
    expect(dots()).toHaveLength(2);
    expect(dots()[0].className).toMatch(/dotOn/);
    act(() => scrollTo(1));
    expect(dots()[1].className).toMatch(/dotOn/);
    expect(dots()[0].className).not.toMatch(/dotOn/);
    expect(getComputedStyle(container.querySelector('[class*="dots"]')).flexDirection).not.toBe('row-reverse');
  });

  it('autoplay every 6s scrolls one slide start-to-start in RTL (negative offset)', async () => {
    const { track, sw } = await mount(3, w);
    await tick(AUTOPLAY_MS - 1);
    expect(track.scrollTo).not.toHaveBeenCalled();
    await tick(1);
    expect(track.scrollTo).toHaveBeenCalledWith({ left: -(sw + GAP), behavior: 'smooth' });
  });
});

describe('PromoCarousel behaviour', () => {
  it('three banners loop back to the first', async () => {
    const { track, scrollTo } = await mount(3);
    act(() => scrollTo(2));
    await tick(AUTOPLAY_MS);
    expect(track.scrollTo).toHaveBeenLastCalledWith({ left: -0, behavior: 'smooth' });
  });

  it('two banners advance once to the last and then stop', async () => {
    const { track, scrollTo } = await mount(2);
    await tick(AUTOPLAY_MS);
    expect(track.scrollTo).toHaveBeenCalledTimes(1);
    act(() => scrollTo(1));
    await tick(AUTOPLAY_MS * 3);
    expect(track.scrollTo).toHaveBeenCalledTimes(1);
  });

  it('pauses while touched or hovered, resumes after', async () => {
    const { track } = await mount(3);
    fireEvent.pointerDown(track);
    await tick(AUTOPLAY_MS * 2);
    expect(track.scrollTo).not.toHaveBeenCalled();
    fireEvent.pointerUp(track);
    await tick(AUTOPLAY_MS);
    expect(track.scrollTo).toHaveBeenCalledTimes(1);
    fireEvent.mouseEnter(track);
    await tick(AUTOPLAY_MS * 2);
    expect(track.scrollTo).toHaveBeenCalledTimes(1);
  });

  it('pauses while the tab is hidden', async () => {
    const { track } = await mount(3);
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    await tick(AUTOPLAY_MS * 2);
    expect(track.scrollTo).not.toHaveBeenCalled();
  });

  it('is off for prefers-reduced-motion', async () => {
    setViewport(360, { reduced: true });
    const { track } = await mount(3);
    await tick(AUTOPLAY_MS * 3);
    expect(track.scrollTo).not.toHaveBeenCalled();
  });

  it('is off when data saver is on', async () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    const { track } = await mount(3);
    await tick(AUTOPLAY_MS * 3);
    expect(track.scrollTo).not.toHaveBeenCalled();
    delete navigator.connection;
  });

  it('long Arabic title and subtitle render inside clamped classes; text vs image templates', async () => {
    const long = 'عرض خاص طويل جدا '.repeat(12);
    const items = [
      { id: 1, title: long, subtitle: long, cta_label: 'تصفح', layout: 'text', theme: 'navy' },
      { id: 2, title: 'صورة', layout: 'image', image_url: '/a.jpg', theme: 'sun' },
      { id: 3, title: 'جانبية', layout: 'split', image_url: '/b.jpg', theme: 'paper' },
    ];
    const { container } = await mount(3, 360, items);
    const banners = container.querySelectorAll('[class*="banner"]');
    expect(banners[0].className).toMatch(/text/);
    expect(banners[1].className).toMatch(/image/);
    expect(banners[2].className).toMatch(/split/);
    expect(banners[0].querySelector('[class*="title"]')).toBeTruthy();
    expect(banners[0].querySelector('[class*="subtitle"]')).toBeTruthy();
  });
});

describe('admin PromoPreview uses the same banner contract', () => {
  const promo = { id: 0, title: 'عنوان', subtitle: 'وصف', cta_label: 'تصفح', layout: 'text', theme: 'ink' };
  it('mobile frame is the 16px-margin track width of a 375 phone, banner fills it', () => {
    setViewport(1024);
    const { container } = render(<PromoPreview promo={promo} placement="home_hero" />);
    const inner = container.querySelector('[class*="scaleInner"]');
    expect(inner.style.inlineSize).toBe(`${trackWidth(375)}px`);
    expect(container.querySelector('[class*="banner"]').className).toMatch(/text/);
  });
  it('image template uses the image class (2:1) and text template the text class', () => {
    setViewport(1024);
    const a = render(<PromoBanner promo={{ ...promo, layout: 'image', image_url: '/a.jpg' }} as="div" />);
    expect(a.container.firstChild.className).toMatch(/image/);
    a.unmount();
    const b = render(<PromoBanner promo={promo} as="div" />);
    expect(b.container.firstChild.className).toMatch(/text/);
    expect(b.container.querySelector('[class*="footer"]')).toBeTruthy();
  });
});
