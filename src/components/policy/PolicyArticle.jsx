import React from 'react';
import { MessageCircle, MapPin, Phone, Link2, Printer } from 'lucide-react';
import { buildWhatsAppLink } from '../../utils/shopSettings';
import { POLICY_META, POLICY_VALUES, formatPolicyDate } from '../../content/policies';
import { POLICY_UI } from '../../content/policies/ui';
import PolicyText from './PolicyText';
import styles from './Policy.module.css';

/** Contact details come from the shop settings only; nothing is written into the page itself. */
export function ContactBlock({ shop, lang }) {
  const ui = POLICY_UI[lang];
  if (!shop) return <p className={styles.paragraph}>{ui.contactMissing}</p>;
  const wa = buildWhatsAppLink(shop.whatsapp, ui.waText);
  const phone = shop.contact_phone || shop.phone;
  if (!shop.address && !phone && !wa) {
    return (
      <p className={styles.todo} role="note">
        <strong>{ui.todo}</strong>
        <span>{ui.contactTodo}</span>
      </p>
    );
  }
  return (
    <ul className={styles.contactList}>
      {shop.address && <li><MapPin size={18} aria-hidden="true" /><span>{shop.address}</span></li>}
      {phone && <li><Phone size={18} aria-hidden="true" /><bdi dir="ltr">{phone}</bdi></li>}
      {wa && (
        <li>
          <MessageCircle size={18} aria-hidden="true" />
          <a href={wa} target="_blank" rel="noopener noreferrer" className={styles.link}>{ui.whatsapp}</a>
        </li>
      )}
    </ul>
  );
}

function Block({ block, ctx }) {
  if (block.type === 'p') return <p className={styles.paragraph}><PolicyText text={block.text[ctx.lang]} ctx={ctx} /></p>;
  if (block.type === 'list') {
    return (
      <ul className={styles.list}>
        {block.items.map((it, i) => <li key={i}><PolicyText text={it[ctx.lang]} ctx={ctx} /></li>)}
      </ul>
    );
  }
  if (block.type === 'contact') return <ContactBlock shop={ctx.shop} lang={ctx.lang} />;
  return null;
}

/** Title block: last updated and effective dates (the effective date is a TODO-OWNER placeholder until confirmed). */
function DateLine({ ctx }) {
  const ui = POLICY_UI[ctx.lang];
  return (
    <p className={styles.dates}>
      <span>{ui.lastUpdated}: <bdi>{formatPolicyDate(POLICY_META.updatedDate, ctx.lang)}</bdi></span>
      <span aria-hidden="true" className={styles.sep}>|</span>
      <span>{ui.effective}: <PolicyText text="{{effective_date}}" ctx={ctx} /></span>
    </p>
  );
}

/**
 * Article layout for the policy pages: sticky table of contents on wide screens, a collapsible one on
 * small screens, anchor links on every heading, 68ch measure, print styles in the CSS module.
 * @param {{policy: object, lang: 'ar'|'en', shop: object|null, toc?: boolean, children?: React.ReactNode}} props
 */
export default function PolicyArticle({ policy, lang, shop, toc = true, children }) {
  const ctx = { lang, meta: POLICY_META, values: POLICY_VALUES, shop };
  const ui = POLICY_UI[lang];
  const showToc = toc && policy.sections.length > 2;
  const tocNav = (
    <nav aria-label={ui.toc} className={styles.tocNav}>
      <ol className={styles.tocList}>
        {policy.sections.map((s) => (
          <li key={s.id}><a href={`#${s.id}`} className={styles.tocLink}>{s.heading[lang]}</a></li>
        ))}
      </ol>
    </nav>
  );
  return (
    <div className={`${styles.layout} ${showToc ? styles.withToc : ''}`} lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {showToc && (
        <>
          <aside className={styles.tocDesktop}>
            <p className={styles.tocTitle}>{ui.toc}</p>
            {tocNav}
          </aside>
          <details className={styles.tocMobile}>
            <summary className={styles.tocSummary}>{ui.toc}</summary>
            {tocNav}
          </details>
        </>
      )}
      <article className={styles.article}>
        <header className={styles.articleHead}>
          <h1 className={styles.title}>{policy.title[lang]}</h1>
          <p className={styles.intro}><PolicyText text={policy.intro[lang]} ctx={ctx} /></p>
          <DateLine ctx={ctx} />
          <button type="button" className={styles.printBtn} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            <span>{ui.print}</span>
          </button>
        </header>
        {policy.sections.map((s) => (
          <section key={s.id} aria-labelledby={`h-${s.id}`} className={styles.section}>
            <h2 id={s.id} className={styles.heading}>
              <span id={`h-${s.id}`}>{s.heading[lang]}</span>
              <a href={`#${s.id}`} className={styles.anchor} aria-label={`${ui.sectionLink}: ${s.heading[lang]}`}>
                <Link2 size={16} aria-hidden="true" />
              </a>
            </h2>
            {s.blocks.map((b, i) => <Block key={i} block={b} ctx={ctx} />)}
          </section>
        ))}
        {children}
      </article>
    </div>
  );
}
