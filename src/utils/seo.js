/**
 * JSON-LD helpers. Only facts that exist in the data are emitted; nothing is invented
 * (no phone/address/hours unless the shop settings contain them).
 */
const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

export function organizationLd(shop) {
  if (!shop) return null;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: shop.shop_name || shop.name,
    url: ORIGIN(),
    inLanguage: 'ar',
  };
  if (shop.address) ld.address = { '@type': 'PostalAddress', streetAddress: shop.address };
  if (shop.phone) ld.telephone = shop.phone;
  if (shop.working_hours) ld.openingHours = shop.working_hours;
  return ld;
}

export function productLd(product, imageUrl) {
  if (!product || !product.name || !(Number(product.price_sdg) > 0)) return null;
  const inStock = product.stock_status !== 'out_of_stock' && product.stock_quantity !== 0;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    ...(imageUrl ? { image: [imageUrl] } : {}),
    ...(product.brand?.name ? { brand: { '@type': 'Brand', name: product.brand.name } } : {}),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'SDG',
      price: String(Math.round(Number(product.price_sdg))),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition:
        product.condition === 'new' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
      url: `${ORIGIN()}/products/${product.slug}`,
    },
  };
}

/** Insert or replace <script type="application/ld+json" id=...>; returns a cleanup function. */
export function setJsonLd(id, data) {
  if (typeof document === 'undefined') return () => {};
  const old = document.getElementById(id);
  if (old) old.remove();
  if (!data) return () => {};
  const el = document.createElement('script');
  el.type = 'application/ld+json';
  el.id = id;
  el.textContent = JSON.stringify(data);
  document.head.appendChild(el);
  return () => el.remove();
}
