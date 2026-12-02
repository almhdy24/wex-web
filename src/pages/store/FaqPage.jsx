import React, { useMemo, useState, useEffect } from 'react';
import { ChevronDown, Search, MessageCircle, Phone } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import Page from '../../components/common/Page';
import AppBar from '../../components/common/AppBar';
import PageState from '../../components/policy/PageState';
import LangToggle from '../../components/policy/LangToggle';
import { PageBlocks } from '../../components/policy/PolicyArticle';
import { useContentLang } from '../../components/policy/useContentLang';
import { PAGE_UI, PAGE_AR } from '../../components/policy/pageUi';
import useStorePage from '../../hooks/useStorePage';
import { buildWhatsAppLink, buildTelLink } from '../../utils/shopSettings';
import { parseBody, groupFaq, blocksText } from '../../utils/storePage';
import policyStyles from '../../components/policy/Policy.module.css';
import styles from './FaqPage.module.css';

/**
 * FAQ from the stored `faq` page (admin pages editor): each '### ' line is a question that expands to its answer,
 * '## ' lines are categories. There is no built-in question list.
 */
export default function FaqPage() {
  const outlet = useOutletContext();
  const [lang, setLang] = useContentLang();
  const [state, reload] = useStorePage('faq', lang);
  const ready = state.status === 'ready' ? state : null;
  const shownLang = ready ? ready.page.lang : lang;
  const ui = PAGE_UI[shownLang];
  const title = ready ? ready.page.title : '';
  const whatsappUrl = buildWhatsAppLink(outlet?.shopInfo?.whatsapp);
  const telUrl = buildTelLink(outlet?.shopInfo?.phone);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState({});

  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  const blocks = useMemo(() => (ready ? parseBody(ready.page.body) : []), [ready]);
  const groups = useMemo(() => groupFaq(blocks), [blocks]);

  const filtered = useMemo(() => {
    if (!groups) return null;
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({ ...g, items: g.items.filter((it) => it.q.toLowerCase().includes(q) || blocksText(it.answer).toLowerCase().includes(q)) }))
      .filter((g) => g.items.length > 0);
  }, [groups, query]);

  const searching = query.trim().length > 0;
  return (
    <div className={styles.pageWrapper} data-store-page="faq">
      <AppBar tone="navy" titleAs="p" style={{ '--header-bottom': '36px' }} title={title || PAGE_AR.pages} showBack showCart={false} />
      <Page className={styles.container}>
        <PageState state={state} onRetry={reload} />

        {ready && (
          <div lang={shownLang} dir={shownLang === 'ar' ? 'rtl' : 'ltr'} className={styles.faqRoot}>
            {ready.hasEn && <div className={styles.toolbar}><LangToggle lang={shownLang} onChange={setLang} /></div>}
            <header className={styles.heroHeader}>
              <h1 className={styles.title}>{ready.page.title}</h1>
              {ready.cached && <p className={policyStyles.note} role="status">{ui.cached}</p>}
              {groups && (
                <div className={styles.searchBox}>
                  <Search size={18} className={styles.searchIcon} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={ui.searchFaq}
                    className={styles.searchInput}
                    aria-label={ui.searchFaq}
                  />
                </div>
              )}
            </header>

            {!groups && (
              <article className={policyStyles.article}>
                <PageBlocks blocks={blocks} lang={shownLang} />
              </article>
            )}

            {groups && (
              <div className={styles.faqList}>
                {filtered.length === 0 ? (
                  <div className={styles.noResults}>
                    <p>{ui.noResults}</p>
                    <button type="button" onClick={() => setQuery('')} className={styles.clearSearchBtn}>
                      {ui.showAll}
                    </button>
                  </div>
                ) : filtered.map((cat) => (
                  <section key={cat.id} className={styles.categorySection}>
                    {cat.title && <h2 className={styles.categoryTitle}>{cat.title}</h2>}
                    {cat.intro.length > 0 && <div className={styles.intro}><PageBlocks blocks={cat.intro} lang={shownLang} /></div>}
                    <div className={styles.itemsGroup}>
                      {cat.items.map((item) => {
                        const isOpen = Boolean(open[item.id]) || searching;
                        const panel = `faq-panel-${item.id}`;
                        return (
                          <article key={item.id} className={styles.accordionItem}>
                            <h3 className={styles.questionHeading}>
                              <button
                                type="button"
                                onClick={() => setOpen((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                                className={styles.accordionHeader}
                                aria-expanded={isOpen}
                                aria-controls={panel}
                              >
                                <span className={styles.questionText}>{item.q}</span>
                                <ChevronDown size={18} className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`} aria-hidden="true" />
                              </button>
                            </h3>
                            {isOpen && (
                              <div id={panel} className={styles.accordionBody}>
                                <PageBlocks blocks={item.answer} lang={shownLang} />
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {(whatsappUrl || telUrl) && (
              <div className={styles.supportCard}>
                <div className={styles.supportActions}>
                  {whatsappUrl && (
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={styles.whatsappBtn}>
                      <MessageCircle size={16} aria-hidden="true" />
                      <span>تواصل عبر واتساب</span>
                    </a>
                  )}
                  {telUrl && (
                    <a href={telUrl} className={styles.callBtn}>
                      <Phone size={16} aria-hidden="true" />
                      <span>اتصل بالمحل</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Page>
    </div>
  );
}
