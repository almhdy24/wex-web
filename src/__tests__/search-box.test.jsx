// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('../api/catalog', () => ({
  catalogApi: { getSuggestions: vi.fn() },
}));
import { catalogApi } from '../api/catalog';
import SearchBox from '../components/store/SearchBox';

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname + l.search}</output>;
}

const renderBox = (props = {}) => render(
  <MemoryRouter><SearchBox {...props} /><Where /></MemoryRouter>,
);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  catalogApi.getSuggestions.mockReset();
  catalogApi.getSuggestions.mockResolvedValue({ data: { products: [{ id: 1, slug: 'dell-7490', name: 'Dell Latitude 7490', type: 'laptop' }], brands: [{ id: 2, name: 'Dell', slug: 'dell' }] } });
});
afterEach(() => vi.useRealTimers());

describe('SearchBox', () => {
  it('sends one suggestions request per 300 ms pause, not per keystroke', async () => {
    renderBox();
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    for (const v of ['de', 'del', 'dell']) fireEvent.change(input, { target: { value: v } });
    await act(async () => { await vi.advanceTimersByTimeAsync(299); });
    expect(catalogApi.getSuggestions).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(2); });
    expect(catalogApi.getSuggestions).toHaveBeenCalledTimes(1);
    expect(catalogApi.getSuggestions.mock.calls[0][0]).toBe('dell');
  });

  it('does not search below 2 characters', async () => {
    renderBox();
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'd' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(catalogApi.getSuggestions).not.toHaveBeenCalled();
  });

  it('moves with the arrow keys and opens the product on Enter', async () => {
    renderBox();
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'dell' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(screen.getAllByRole('option').length).toBe(3); // brand, product, show all
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toMatch(/p1$/);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/products/dell-7490');
  });

  it('Enter without a highlighted option searches the typed text and remembers it', async () => {
    renderBox();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'ThinkPad' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/products?q=ThinkPad');
    expect(JSON.parse(localStorage.getItem('wex_recent_searches'))).toEqual(['ThinkPad']);
  });

  it('Escape closes the list; a blocked localStorage does not break search', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    renderBox();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'hp' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/products?q=hp');
    spy.mockRestore();
  });
});
