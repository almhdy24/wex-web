import React, { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { MessageCircle, MapPin, Phone } from 'lucide-react';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import { POLICIES, POLICY_LINKS } from '../../content/policies';
import { shopApi } from '../../api/shop';
import { normalizeShopInfo, buildWhatsAppLink } from '../../utils/shopSettings';
import { formatHoursAr } from '../../utils/arabicDuration';
import styles from './PolicyPage.module.css';

/** Contact details come from the shop settings only; nothing is written into the page itself. */
function ContactBlock({ shop }) {
  if (!shop) {
    return <p className={styles.paragraph}>تفاصيل التواصل غير متاحة الآن. أعد المحاولة لاحقًا.</p>;
  }
  const wa = buildWhatsAppLink(shop.whatsapp, 'مرحبًا، أريد الاستفسار.');
  const phone = shop.contact_phone || shop.phone;
  if (!shop.address && !phone && !wa) {
    return (
      <p className={styles.todo} role="note">
        <strong>TODO-OWNER</strong>
        <span>أضف عنوان المحل ورقم الهاتف في إعدادات المتجر.</span>
      </p>
    );
  }
  return (
    <ul className={styles.contactList}>
      {shop.address && (
        <li><MapPin size={18} aria-hidden="true" /><span>{shop.address}</span></li>
      )}
      {phone && (
        <li><Phone size={18} aria-hidden="true" /><bdi dir="ltr">{phone}</bdi></li>
      )}
      {wa && (
        <li>
          <MessageCircle size={18} aria-hidden="true" />
          <a href={wa} target="_blank" rel="noopener noreferrer" className={styles.link}>راسلنا على واتساب</a>
        </li>
      )}
    </ul>
  );
}

function Block({ block, shop }) {
  if (typeof block === 'string') return <p className={styles.paragraph}>{block}</p>;
  if (block.list) {
    return <ul className={styles.list}>{block.list.map((t) => <li key={t}>{t}</li>)}</ul>;
  }
  if (block.todoOwner) {
    return (
      <p className={styles.todo} role="note">
        <strong>TODO-OWNER</strong>
        <span>{block.todoOwner}</span>
      </p>
    );
  }
  if (block.priceLock) {
    return (
      <p className={styles.paragraph}>
        بعد تأكيد الطلب يُثبَّت السعر لمدة {formatHoursAr(shop?.lockHours || 4)} لتحويل المبلغ ورفع إشعار التحويل.
      </p>
    );
  }
  if (block.contact) return <ContactBlock shop={shop} />;
  return null;
}

/**
 * Policy pages (/privacy /terms /returns /delivery /contact) from src/content/policies.
 * @param {{slug: 'privacy'|'terms'|'returns'|'delivery'|'contact'}} props
 */
export default function PolicyPage({ slug }) {
  const policy = POLICIES[slug];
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

  useEffect(() => {
    if (policy) document.title = `${policy.title} | ويكس تكنولوجي`;
  }, [policy]);

  if (!policy) return null;

  return (
    <div className={styles.pageWrapper}>
      <AppBar tone="navy" title={policy.title} showBack backTo="/" showCart={false} />
      <Page className={styles.container}>
        <article className={styles.card}>
          <p className={styles.intro}>{policy.intro}</p>
          {policy.sections.map((s) => (
            <section key={s.id} aria-labelledby={`policy-${s.id}`} className={styles.section}>
              <h2 id={`policy-${s.id}`} className={styles.heading}>{s.heading}</h2>
              {s.blocks.map((b, i) => <Block key={i} block={b} shop={shop} />)}
            </section>
          ))}
        </article>
        <nav className={styles.more} aria-label="صفحات المتجر">
          {POLICY_LINKS.filter((l) => l.to !== policy.path).map((l) => (
            <Link key={l.to} to={l.to} className={styles.moreLink}>{l.label}</Link>
          ))}
        </nav>
      </Page>
    </div>
  );
}
