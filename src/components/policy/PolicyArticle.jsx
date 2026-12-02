import React, { useMemo } from 'react';
import { Link2, Printer } from 'lucide-react';
import DateText from '../common/DateText';
import { parseBody, tocOf, splitLinks } from '../../utils/storePage';
import { PAGE_UI } from './pageUi';
import styles from './Policy.module.css';

/** A text line with its links (https, mailto, tel, bare email) made clickable; nothing else is interpreted. */
export function LinkedText({ text }) {
  return splitLinks(text).map((part, i) => (part.kind === 'link'
    ? <a key={i} href={part.href} className={styles.link} {...(part.href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><bdi dir="ltr">{part.text}</bdi></a>
    : <React.Fragment key={i}>{part.text}</React.Fragment>));
}

/** Paragraph: a single newline is a line break. */
function Paragraph({ lines }) {
  return (
    <p className={styles.paragraph}>
      {lines.map((ln, i) => (
        <React.Fragment key={i}>
          {i > 0 && <br />}
          <LinkedText text={ln} />
        </React.Fragment>
      ))}
    </p>
  );
}

/**
 * Blocks of a stored page: headings (anchored), sub-headings, lists, paragraphs and the delete-account form slot.
 * Shared by the storefront and the admin preview so both show exactly the same layout.
 * @param {{blocks: import('../../utils/storePage').PageBlock[], lang: 'ar'|'en', formSlot?: React.ReactNode}} props
 */
export function PageBlocks({ blocks, lang, formSlot = null }) {
  const ui = PAGE_UI[lang];
  return blocks.map((b, i) => {
    if (b.type === 'h2') {
      return (
        <h2 key={i} id={b.id} className={styles.heading}>
          <span>{b.text}</span>
          <a href={`#${b.id}`} className={styles.anchor} aria-label={`${ui.sectionLink}: ${b.text}`}>
            <Link2 size={16} aria-hidden="true" />
          </a>
        </h2>
      );
    }
    if (b.type === 'h3') return <h3 key={i} id={b.id} className={styles.subheading}>{b.text}</h3>;
    if (b.type === 'ul') {
      return (
        <ul key={i} className={styles.list}>
          {b.items.map((it, j) => <li key={j}><LinkedText text={it} /></li>)}
        </ul>
      );
    }
    if (b.type === 'form') return <div key={i} className={styles.formSlot}>{formSlot}</div>;
    return <Paragraph key={i} lines={b.lines} />;
  });
}

/**
 * Article layout of a stored page: 68ch measure, sticky table of contents on wide screens (collapsible on small
 * ones) built from the '## ' headings, anchor links, effective and last-updated dates, print styles.
 * @param {{page: {title: string, body: string, effective_date?: string|null, updated_at?: string|null, lang: 'ar'|'en'},
 *   formSlot?: React.ReactNode, toc?: boolean, noteSlot?: React.ReactNode, children?: React.ReactNode}} props
 */
export default function PolicyArticle({ page, formSlot = null, toc = true, noteSlot = null, children = null }) {
  const lang = page.lang === 'en' ? 'en' : 'ar';
  const ui = PAGE_UI[lang];
  const blocks = useMemo(() => parseBody(page.body), [page.body]);
  const entries = useMemo(() => tocOf(blocks), [blocks]);
  const showToc = toc && entries.length > 2;
  const tocNav = (
    <nav aria-label={ui.toc} className={styles.tocNav}>
      <ol className={styles.tocList}>
        {entries.map((s) => <li key={s.id}><a href={`#${s.id}`} className={styles.tocLink}>{s.text}</a></li>)}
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
          <h1 className={styles.title}>{page.title}</h1>
          {(page.effective_date || page.updated_at) && (
            <p className={styles.dates}>
              {page.effective_date && <span>{ui.effective}: <DateText value={`${page.effective_date}T12:00:00Z`} /></span>}
              {page.effective_date && page.updated_at && <span aria-hidden="true" className={styles.sep}>|</span>}
              {page.updated_at && <span>{ui.lastUpdated}: <DateText value={page.updated_at} /></span>}
            </p>
          )}
          {noteSlot}
          <button type="button" className={styles.printBtn} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            <span>{ui.print}</span>
          </button>
        </header>
        <div className={styles.body}>
          <PageBlocks blocks={blocks} lang={lang} formSlot={formSlot} />
        </div>
        {children}
      </article>
    </div>
  );
}
