import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import DeveloperCredit from '../../components/common/DeveloperCredit';
import PolicyArticle from '../../components/policy/PolicyArticle';
import PageState from '../../components/policy/PageState';
import LangToggle from '../../components/policy/LangToggle';
import DeleteAccountForm from '../../components/policy/DeleteAccountForm';
import { useContentLang } from '../../components/policy/useContentLang';
import { PAGE_UI, PAGE_AR } from '../../components/policy/pageUi';
import useStorePage from '../../hooks/useStorePage';
import { STORE_PAGE_LINKS } from '../../utils/storePage';
import styles from './StorePage.module.css';

/**
 * A public store page (privacy, terms, returns, delivery, contact, delete-account, about, or /p/:slug) rendered
 * ONLY from the page stored in the API and edited in the admin. There is no built-in text: when the API has no
 * active page the screen says so and nothing else.
 * @param {{slug?: string}} props slug from the route when not given as a prop
 */
export default function StorePage({ slug: slugProp = null }) {
  const params = useParams();
  const slug = slugProp || params.slug || '';
  const [lang, setLang] = useContentLang();
  const [state, reload] = useStorePage(slug, lang);
  const ready = state.status === 'ready' ? state : null;
  const shownLang = ready ? ready.page.lang : lang;
  const ui = PAGE_UI[shownLang];
  const title = ready ? ready.page.title : '';

  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  return (
    <div className={styles.pageWrapper} data-store-page={slug}>
      <AppBar tone="navy" titleAs="p" title={title || PAGE_AR.pages} showBack backTo="/" showCart={false} />
      <Page className={styles.container}>
        <PageState state={state} onRetry={reload} />

        {ready && (
          <>
            {ready.hasEn && <div className={styles.toolbar}><LangToggle lang={shownLang} onChange={setLang} /></div>}
            <PolicyArticle
              page={ready.page}
              formSlot={<DeleteAccountForm lang={shownLang} />}
              noteSlot={ready.cached ? <p className={styles.cached} role="status">{ui.cached}</p> : null}
            />
            {slug === 'about' && <DeveloperCredit />}
            <nav className={styles.more} aria-label={ui.pages} lang={shownLang} dir={shownLang === 'ar' ? 'rtl' : 'ltr'}>
              {STORE_PAGE_LINKS.filter((l) => l.slug !== slug).map((l) => (
                <Link key={l.to} to={`${l.to}?lang=${shownLang}`} className={styles.moreLink}>{shownLang === 'en' ? l.labelEn : l.label}</Link>
              ))}
            </nav>
          </>
        )}
      </Page>
    </div>
  );
}
