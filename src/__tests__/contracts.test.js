import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  HAVE_CONTRACTS, SKIP_NOTE, loadContract, schemaFields, checkContract, readSrc,
} from './helpers/contract';
import { ORDER_STATUS_KEYS_ALL, FALLBACK_STATUS_LABELS } from '../utils/orderStatusLabels';
import { NET_DEFAULTS, resolveNetConfig } from '../net/config.js';

const d = HAVE_CONTRACTS ? describe : describe.skip;
if (!HAVE_CONTRACTS) console.warn(SKIP_NOTE);

const clean = (r) => ({ unhandled: r.unhandled, notInSchema: r.notInSchema, staleAllow: r.staleAllow });
const OK = { unhandled: [], notInSchema: [], staleAllow: [] };

d('API contracts (docs/contracts) against the web', () => {
  it('promotions: every schema field is read by the banner components or allowlisted', () => {
    const schema = loadContract('promotion');
    const r = checkContract({
      fields: schemaFields(schema, 'promotion'),
      scanFiles: ['src/components/promo/PromoBanner.jsx', 'src/components/promo/PromoCarousel.jsx', 'src/api/promotions.js'],
      readFiles: ['src/components/promo/PromoBanner.jsx', 'src/components/promo/PromoCarousel.jsx', 'src/api/promotions.js'],
      objs: ['promo', 'it'],
      allowUnread: { status: 'admin list label (نشط/مجدول...); the store only receives live promotions' },
    });
    expect(clean(r)).toEqual(OK);
  });

  it('trust points: title and sub are read; active and target are allowlisted', () => {
    const schema = loadContract('trust-point');
    const r = checkContract({
      fields: schemaFields(schema, 'trustPoint'),
      scanFiles: ['src/components/common/TrustPoints.jsx'],
      readFiles: ['src/components/common/TrustPoints.jsx'],
      objs: ['p'],
      allowUnread: {
        icon: 'the web strip draws one fixed shield; the icon name is for the app',
        active: 'the API serves active points only, the filter is server side',
        target: 'reserved for a link target; the web strip is not clickable',
      },
    });
    expect(clean(r)).toEqual(OK);
  });

  it('shop info: normalizeShopInfo and the store read the schema fields; legacy aliases are explicit', () => {
    const schema = loadContract('shop');
    const store = [
      'src/utils/shopSettings.js', 'src/layouts/StoreLayout.jsx', 'src/components/store/StoreFooter.jsx',
      'src/components/desktop/DesktopHeader.jsx', 'src/pages/store/CheckoutPage.jsx', 'src/pages/store/CartPage.jsx',
      'src/pages/store/HomePage.jsx', 'src/components/common/PriceNotice.jsx', 'src/hooks/useAppConfig.js', 'src/utils/seo.js',
    ];
    const r = checkContract({
      fields: schemaFields(schema),
      scanFiles: store,
      readFiles: ['src/utils/shopSettings.js'],
      objs: ['info'],
      allowUnread: {
        social_facebook: 'not shown on the web store yet (links come from the stored contact page)',
        social_instagram: 'not shown on the web store yet (links come from the stored contact page)',
        delivery_notes: 'delivery text is the stored page /pages/delivery, not /shop',
        policy_inspection_title: 'policy text is the stored pages, not /shop (owner decision round D)',
        policy_inspection: 'policy text is the stored pages, not /shop',
        policy_pickup: 'policy text is the stored pages, not /shop',
        policy_return: 'policy text is the stored returns page; the one-line note is read by the app',
        returns_note: 'retired alias of policy_return',
        extra_delivery_note: 'delivery text is the stored page /pages/delivery',
        inspection_note: 'policy text is the stored pages, not /shop',
      },
      allowNotInSchema: {
        shop_name: 'legacy alias fallback; /shop sends name',
        shop_address: 'legacy alias fallback; /shop sends address',
        shop_phone: 'legacy alias fallback; /shop sends phone',
        contact_phone: 'legacy alias fallback; /shop sends phone',
        shop_whatsapp: 'legacy alias fallback; /shop sends whatsapp',
        whatsapp_number: 'alias used by /app-config; /shop sends whatsapp',
        business_hours: 'legacy alias fallback; /shop sends working_hours',
        price_lock_hours: 'the /app-config name of lock_hours, accepted as a fallback',
        discountPercent: 'camelCase alias of app_discount_percent written by normalizeShopInfo itself',
      },
    });
    expect(clean(r)).toEqual(OK);
  });

  it('shop fixture only has fields the schema knows', () => {
    const schema = loadContract('shop');
    const fixture = JSON.parse(readFileSync(resolve(__dirname, '../../tests/fixtures/shop.json'), 'utf8')).data;
    const known = new Set(schemaFields(schema));
    const legacyFixtureKeys = new Set(['shop_name', 'shop_address', 'shop_phone', 'shop_whatsapp', 'shop_hours']);
    const unknown = Object.keys(fixture).filter((k) => !known.has(k) && !legacyFixtureKeys.has(k));
    expect(unknown).toEqual([]);
  });

  it('stored pages: list item and page fields are read by the page hooks or allowlisted', () => {
    const schema = loadContract('page');
    const files = [
      'src/hooks/useStorePage.js', 'src/hooks/useStorePageList.js', 'src/utils/storePage.js',
      'src/components/policy/PolicyArticle.jsx', 'src/pages/store/StorePage.jsx', 'src/components/store/StoreFooter.jsx',
    ];
    const page = checkContract({
      fields: schemaFields(schema, 'page'),
      scanFiles: files,
      readFiles: ['src/hooks/useStorePage.js'],
      objs: ['page', 'cached'],
      allowUnread: {},
    });
    expect(clean(page)).toEqual(OK);
    const list = checkContract({
      fields: schemaFields(schema, 'listItem'),
      scanFiles: files,
      readFiles: ['src/hooks/useStorePageList.js'],
      objs: ['p'],
      strict: true,
      allowUnread: { id: 'the web keys pages by slug', updated_at: 'the footer list does not show dates' },
    });
    expect(clean(list)).toEqual(OK);
  });

  it('recent purchases: label, product_name, thumbnail and purchased_at are read; nothing personal exists', () => {
    const schema = loadContract('recent-purchase');
    const fields = schemaFields(schema, 'recentPurchase');
    const r = checkContract({
      fields,
      scanFiles: ['src/components/store/RecentPurchasesToast.jsx', 'src/features/recentPurchases/recentPurchasesLogic.js'],
      readFiles: ['src/components/store/RecentPurchasesToast.jsx', 'src/features/recentPurchases/recentPurchasesLogic.js'],
      objs: ['currentItem', 'item'],
      allowNotInSchema: { image_url: 'legacy fallback for thumbnail' },
    });
    expect(clean(r)).toEqual(OK);
    expect(fields.some((f) => /name$|phone|email|address|order_number/.test(f) && f !== 'product_name')).toBe(false);
  });

  it('coupon quote: the checkout reads the quote, line and coupon fields or allowlists them', () => {
    const schema = loadContract('coupon-quote');
    const files = ['src/pages/store/CheckoutPage.jsx', 'src/components/store/CheckoutSummary.jsx', 'src/api/orders.js', 'src/context/CartContext.jsx'];
    const fields = [...new Set([
      ...schemaFields(schema), ...schemaFields(schema, 'line'), ...schemaFields(schema, 'couponValid'), ...schemaFields(schema, 'couponRejected'),
    ])];
    const r = checkContract({
      fields,
      scanFiles: files,
      readFiles: ['src/pages/store/CheckoutPage.jsx'],
      objs: ['q', 'l', 'coupon', 'data', 'quote\\.data'],
      strict: true,
      allowNotInSchema: {
        order_number: 'read from the POST /orders response (res.data), not from the quote',
        id: 'the order id fallback of the same POST /orders response',
      },
      allowUnread: {
        product_id: 'lines are matched to the cart by position/key, not by this echo',
        quantity: 'the cart owns the quantity',
        unit_price_sdg: 'the cart shows the product price_sdg; the quote total is what is charged',
        line_total_sdg: 'only the order total is shown, not per-line quote totals',
        code: 'the applied code is the one the customer typed (appliedCode)',
        type: 'percent or fixed is not shown; discount_sdg is',
        reason: 'only message (Arabic, from the server) is shown',
      },
    });
    expect(clean(r)).toEqual(OK);
  });

  it('order statuses: the list and labels equal the pinned contract, the label field is read', () => {
    const schema = loadContract('order-statuses');
    expect([...schema.definitions.status.enum].sort()).toEqual([...ORDER_STATUS_KEYS_ALL].sort());
    expect(FALLBACK_STATUS_LABELS).toEqual(schema['x-labels']);
    const r = checkContract({
      fields: schemaFields(schema, 'orderStatus'),
      scanFiles: ['src/utils/orderStatusLabels.js'],
      readFiles: ['src/utils/orderStatusLabels.js'],
      objs: ['order'],
    });
    expect(clean(r)).toEqual(OK);
  });

  it('error event: the admin error log reads every schema field', () => {
    const schema = loadContract('error-event');
    const file = 'src/pages/admin/AdminErrorLogPage.jsx';
    const r = checkContract({
      fields: schemaFields(schema, 'errorEvent'),
      scanFiles: [file],
      readFiles: [file],
      objs: ['event', 'ev'],
    });
    expect(clean(r)).toEqual(OK);
  });

  it('app-config network: the bundled defaults have exactly the schema keys and sit inside its ranges', () => {
    const schema = loadContract('app-config-network');
    expect(Object.keys(schema.properties).sort()).toEqual(Object.keys(NET_DEFAULTS).sort());
    expect([...schema.required].sort()).toEqual(Object.keys(NET_DEFAULTS).sort());
    for (const [key, def] of Object.entries(schema.properties)) {
      if (key === 'probes') continue;
      expect(NET_DEFAULTS[key], key).toBeGreaterThanOrEqual(def.minimum);
      expect(NET_DEFAULTS[key], key).toBeLessThanOrEqual(def.maximum);
    }
    // a server value inside the range is taken as is
    expect(resolveNetConfig({ slow_after_ms: 20000 }).slow_after_ms).toBe(20000);
  });

  it('every contract file is covered by a test above', () => {
    const covered = ['promotion', 'trust-point', 'shop', 'page', 'recent-purchase', 'coupon-quote', 'order-statuses', 'error-event', 'app-config-network', 'spec-schema' /* admin-spec-choice-fields.test.jsx */, 'spec-schema-legacy' /* admin-form-matrix.test.jsx */];
    const dir = process.env.CONTRACT_DIR || resolve(__dirname, '../../../wex-api/docs/contracts');
    const files = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
    expect(files.filter((f) => !covered.includes(f))).toEqual([]);
  });
});

describe('contract checker itself', () => {
  it('flags a schema field that is neither read nor allowlisted', () => {
    const r = checkContract({
      fields: ['title', 'brand_new_field'],
      scanFiles: ['src/components/promo/PromoBanner.jsx'],
      readFiles: ['src/components/promo/PromoBanner.jsx'],
      objs: ['promo'],
      allowUnread: {},
    });
    expect(r.unhandled).toEqual(['brand_new_field']);
  });
  it('flags a web-read field the schema lacks, and a stale allowlist entry', () => {
    const r = checkContract({
      fields: ['title'],
      scanFiles: ['src/components/promo/PromoBanner.jsx'],
      readFiles: ['src/components/promo/PromoBanner.jsx'],
      objs: ['promo'],
      allowUnread: { title: 'no longer needed' },
    });
    expect(r.notInSchema).toContain('subtitle');
    expect(r.staleAllow).toContain('allowUnread:title');
  });
});
