import { describe, it, expect } from 'vitest';
import {
  parseCatalogQuery, serializeCatalogQuery, toListParams, toFacetParams, toggleSpecValue, setSpecRange,
  activeFilterChips, countActiveFilters, clearFilters, catalogKey,
} from '../utils/catalogQuery';

const parse = (s) => parseCatalogQuery(new URLSearchParams(s));

describe('catalog query mapping', () => {
  it('round-trips a full filter state', () => {
    const qs = 'q=dell&category=laptops&brand=Dell&condition=new&min_price_sdg=100&max_price_sdg=900&in_stock=1&sort=price_asc&spec%5Bram_gb%5D=16%2C8&spec%5Bscreen_inch%5D=13-15';
    const state = parse(qs);
    expect(state.spec.ram_gb).toEqual({ values: ['16', '8'] });
    expect(state.spec.screen_inch).toEqual({ min: 13, max: 15 });
    const again = parse(serializeCatalogQuery(state).toString());
    expect(again).toEqual(state);
  });

  it('omits defaults and orders keys canonically', () => {
    expect(serializeCatalogQuery(parse('sort=newest&brand=all')).toString()).toBe('');
    expect(catalogKey(parse('brand=Dell&q=x'))).toBe(catalogKey(parse('q=x&brand=Dell')));
    expect(serializeCatalogQuery(parse('spec[ram_gb]=16,8')).toString()).toBe(serializeCatalogQuery(parse('spec[ram_gb]=8,16')).toString());
  });

  it('accepts legacy links (search, price preset, old sort)', () => {
    const s = parse('search=hp&price=400k-800k&sort=price-high');
    expect(s.q).toBe('hp');
    expect([s.minPrice, s.maxPrice]).toEqual([400000, 800000]);
    expect(s.sort).toBe('price_desc');
  });

  it('ignores junk: unknown sort, negative or non numeric prices, empty spec', () => {
    const s = parse('sort=hack&min_price_sdg=-5&max_price_sdg=abc&spec[ram_gb]=');
    expect(s.sort).toBe('newest');
    expect(s.minPrice).toBeNull();
    expect(s.maxPrice).toBeNull();
    expect(s.spec).toEqual({});
  });

  it('swaps an inverted price range', () => {
    const s = parse('min_price_sdg=900&max_price_sdg=100');
    expect([s.minPrice, s.maxPrice]).toEqual([100, 900]);
  });

  it('builds API params with limit and cursor, facets without sort', () => {
    const s = parse('brand=Dell&sort=featured&spec[ram_gb]=8');
    expect(toListParams(s, { cursor: 'abc', limit: 12 })).toEqual({
      brand: 'Dell', sort: 'featured', 'spec[ram_gb]': '8', limit: 12, cursor: 'abc',
    });
    expect(toFacetParams(s)).toEqual({ brand: 'Dell', 'spec[ram_gb]': '8' });
  });

  it('toggles spec values and ranges', () => {
    let s = parse('');
    s = toggleSpecValue(s, 'ram_gb', '8');
    s = toggleSpecValue(s, 'ram_gb', '16');
    expect(s.spec.ram_gb.values).toEqual(['8', '16']);
    s = toggleSpecValue(toggleSpecValue(s, 'ram_gb', '8'), 'ram_gb', '16');
    expect(s.spec).toEqual({});
    expect(setSpecRange(s, 'screen_inch', 13, null).spec.screen_inch).toEqual({ min: 13, max: null });
    expect(setSpecRange(setSpecRange(s, 'screen_inch', 13, 15), 'screen_inch', null, null).spec).toEqual({});
  });

  it('builds removable chips with facet labels and counts filters', () => {
    const s = parse('brand=Dell&min_price_sdg=100&spec[ram_gb]=8,16');
    const facets = [{ key: 'ram_gb', label: 'الرام', options: [{ value: '8', label: '8 جيجا' }] }];
    const chips = activeFilterChips(s, facets);
    expect(chips.map((c) => c.label)).toEqual(['Dell', 'من 100', '8 جيجا', '16']);
    expect(countActiveFilters(s)).toBe(4);
    expect(chips[0].next.brand).toBe('');
    expect(countActiveFilters(clearFilters(parse('brand=Dell&sort=price_asc')))).toBe(0);
    expect(clearFilters(parse('sort=price_asc')).sort).toBe('price_asc');
  });
});
