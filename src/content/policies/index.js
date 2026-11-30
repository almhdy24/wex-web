/**
 * Policy pages: ONE content source.
 *
 * - Content lives in the JSON files next to this module (ar and en side by side, one file per page).
 * - meta.json: version, dates, feature flags, placeholder declarations. values.json: owner-confirmed facts.
 * - evidence.json maps every sentence to the code that makes it true (docs/POLICY-EVIDENCE.md is generated from it).
 * - scripts/build_policies.mjs exports the same content to public/policies/*.json for the app and the Play listing.
 *
 * Unknown owner facts are never guessed: they render as a visible TODO-OWNER placeholder (see lib.js).
 */
import meta from './meta.json';
import values from './values.json';
import privacy from './privacy.json';
import terms from './terms.json';
import returns from './returns.json';
import delivery from './delivery.json';
import contact from './contact.json';
import deleteAccount from './delete-account.json';
import faq from './faq.json';
import { normalizePolicy, ownerTodos } from './lib';

export { meta as POLICY_META, values as POLICY_VALUES };
export * from './lib';

const RAW = [privacy, terms, returns, delivery, contact, deleteAccount, faq];

/** @type {Record<string, ReturnType<typeof normalizePolicy>>} */
export const POLICIES = Object.fromEntries(RAW.map((r) => [r.slug, normalizePolicy(r, meta.flags)]));
export const POLICY_LIST = Object.values(POLICIES);

/** Links shown in the account page and the footer, in one order. */
export const POLICY_LINKS = [
  { to: '/privacy', label: 'الخصوصية', labelEn: 'Privacy' },
  { to: '/terms', label: 'الشروط', labelEn: 'Terms' },
  { to: '/returns', label: 'المرتجعات', labelEn: 'Returns' },
  { to: '/delivery', label: 'الاستلام والتوصيل', labelEn: 'Pickup and delivery' },
  { to: '/faq', label: 'الأسئلة الشائعة', labelEn: 'FAQ' },
  { to: '/contact', label: 'اتصل بالمحل', labelEn: 'Contact' },
  { to: '/delete-account', label: 'حذف الحساب', labelEn: 'Delete account' },
];

/** Every unresolved owner fact, for the release gate. */
export function listOwnerTodos() {
  return ownerTodos(POLICY_LIST, meta, values);
}
