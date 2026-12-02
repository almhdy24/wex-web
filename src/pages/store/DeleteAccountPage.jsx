import React from 'react';
import AppBar from '../../components/common/AppBar';
import Page from '../../components/common/Page';
import DeleteAccountForm from '../../components/policy/DeleteAccountForm';
import LangToggle from '../../components/policy/LangToggle';
import { useContentLang } from '../../components/policy/useContentLang';
import { DELETE_UI } from '../../components/policy/pageUi';
import styles from './DeleteAccountPage.module.css';

/**
 * /delete-account/request: the real deletion form on its own. The static /delete-account page (served by the
 * server for crawlers and Google Play) links here for {{delete_account_form}}; the stored page text is not
 * duplicated in the app.
 */
export default function DeleteAccountPage() {
  const [lang, setLang] = useContentLang();
  return (
    <div className={styles.pageWrapper} data-policy-page="delete-account-request">
      <AppBar tone="navy" title={DELETE_UI[lang].formTitle} showBack backTo="/delete-account" showCart={false} />
      <Page className={styles.container}>
        <div className={styles.toolbar}><LangToggle lang={lang} onChange={setLang} /></div>
        <DeleteAccountForm lang={lang} />
      </Page>
    </div>
  );
}
