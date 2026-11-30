import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import PolicyArticle from '../../components/policy/PolicyArticle';
import LangToggle from '../../components/policy/LangToggle';
import { useContentLang } from '../../components/policy/useContentLang';
import { POLICIES, POLICY_LINKS, POLICY_META } from '../../content/policies';
import { POLICY_UI } from '../../content/policies/ui';
import { shopApi } from '../../api/shop';
import { normalizeShopInfo } from '../../utils/shopSettings';
import styles from './PolicyPage.module.css';

/** Live shop settings (address, phone, hours, price lock) for the placeholders that come from the shop. */
export function useShopInfo() {
  const outlet = useOutletContext();
  const [shop, setShop] = useState(() => (outlet?.shopInfo ? normalizeShopInfo(outlet.shopInfo) : null));
  useEffect(() => {
    if (shop) return undefined;
    let alive = true;
    shopApi.getShop()
      .then((res) => { if (alive && res?.data) setShop(normalizeShopInfo(res.data)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [shop]);
  return shop;
}

/**
 * Policy pages (/privacy /terms /returns /delivery /contact) from src/content/policies, Arabic by default,
 * English with ?lang=en or the visible toggle.
 * @param {{slug: 'privacy'|'terms'|'returns'|'delivery'|'contact'}} props
 */
export default function PolicyPage({ slug }) {
  const policy = POLICIES[slug];
  const shop = useShopInfo();
  const [lang, setLang] = useContentLang();
  const brand = POLICY_META.brand[lang];

  useEffect(() => {
    if (policy) document.title = `${policy.title[lang]} | ${brand}`;
  }, [policy, lang, brand]);

  if (!policy) return null;
  const ui = POLICY_UI[lang];

  return (
    <div className={styles.pageWrapper} data-policy-page={slug}>
      <AppBar tone="navy" title={policy.title[lang]} showBack backTo="/" showCart={false} />
      <Page className={styles.container}>
        <div className={styles.toolbar}><LangToggle lang={lang} onChange={setLang} /></div>
        <PolicyArticle policy={policy} lang={lang} shop={shop} />
        <nav className={styles.more} aria-label={ui.pages} lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {POLICY_LINKS.filter((l) => l.to !== policy.path).map((l) => (
            <Link key={l.to} to={`${l.to}?lang=${lang}`} className={styles.moreLink}>{lang === 'en' ? l.labelEn : l.label}</Link>
          ))}
        </nav>
      </Page>
    </div>
  );
}
