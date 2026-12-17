import { describe, it, expect } from 'vitest';
import { organizationLd, productLd } from '../utils/seo';

describe('seo JSON-LD', () => {
  it('emits only the shop facts that exist', () => {
    const ld = organizationLd({ shop_name: 'ويكس تكنولوجي', address: '', phone: '', working_hours: '' });
    expect(ld.name).toBe('ويكس تكنولوجي');
    expect(ld.address).toBeUndefined();
    expect(ld.telephone).toBeUndefined();
    expect(ld.openingHours).toBeUndefined();
  });

  it('builds a Product with an SDG offer and availability', () => {
    const ld = productLd({ name: 'Dell XPS', slug: 'dell-xps', price_sdg: 1500000.4, stock_status: 'in_stock', condition: 'used_imported' }, null);
    expect(ld.offers.priceCurrency).toBe('SDG');
    expect(ld.offers.price).toBe('1500000');
    expect(ld.offers.availability).toContain('InStock');
    expect(ld.offers.itemCondition).toContain('UsedCondition');
  });

  it('maps low stock and refurbished condition and encodes the slug', () => {
    const { offers } = productLd({ name: 'Laptop', slug: 'abc 1', price_sdg: 10,
      stock_status: 'low_stock', condition: 'refurbished' });
    expect(offers.availability).toBe('https://schema.org/LimitedAvailability');
    expect(offers.itemCondition).toBe('https://schema.org/RefurbishedCondition');
    expect(offers.url).toMatch(/products\/abc%201$/);
  });

  it('omits unknown facts and invalid prices', () => {
    const p = { name: 'Laptop', slug: 'abc', price_sdg: 10 };
    expect(productLd(p).offers.availability).toBeUndefined();
    expect(productLd(p).offers.itemCondition).toBeUndefined();
    expect(productLd({ ...p, price_sdg: Infinity })).toBeNull();
  });

  it('refuses a product without a price', () => {
    expect(productLd({ name: 'x', price_sdg: 0 }, null)).toBeNull();
  });
});
