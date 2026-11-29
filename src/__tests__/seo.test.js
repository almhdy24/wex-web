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

  it('refuses a product without a price', () => {
    expect(productLd({ name: 'x', price_sdg: 0 }, null)).toBeNull();
  });
});
