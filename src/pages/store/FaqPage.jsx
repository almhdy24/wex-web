import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, Search, HelpCircle, MessageCircle, Phone, MapPin, ShieldCheck, Clock } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { productsApi } from '../../api/products';
import Page from '../../components/common/Page';
import { buildWhatsAppLink, buildTelLink, normalizeShopInfo } from '../../utils/shopSettings';
import AppBar from '../../components/common/AppBar';
import styles from './FaqPage.module.css';
import { renderLockDuration } from '../../utils/arabicDuration';
import { POLICIES, POLICY_META, POLICY_VALUES, resolveToString } from '../../content/policies';
import { useContentLang } from '../../components/policy/useContentLang';

// Built-in questions come from the single policy content source (src/content/policies/faq.json), Arabic or English.
// Tokens resolve from the shop settings (lock hours, address, hours); an item that needs a missing setting is left out.
const buildFaqData = ({ shop, lang }) => {
  const ctx = { lang, meta: POLICY_META, values: POLICY_VALUES, shop };
  const have = (key) => ({ shop_address: shop.address, working_hours: shop.workingHours })[key];
  return POLICIES.faq.faq
    .map((cat) => ({
      category: cat.title[lang],
      items: cat.items
        .filter((it) => it.requires.every((k) => Boolean(have(k))))
        .map((it) => ({ q: resolveToString(it.q[lang], ctx), a: resolveToString(it.a[lang], ctx) })),
    }))
    .filter((cat) => cat.items.length > 0);
};

export default function FaqPage() {
  // Contact numbers come from admin shop settings (StoreLayout outlet context).
  const outlet = useOutletContext();
  const shop = normalizeShopInfo(outlet?.shopInfo);
  const [lang] = useContentLang();
  // Admin FAQ (/admin/faq) when any entries are active; the built-in list otherwise.
  const [adminFaq, setAdminFaq] = useState([]);
  useEffect(() => {
    let alive = true;
    productsApi.getFaq()
      .then((res) => {
        if (!alive || !Array.isArray(res?.data)) return;
        setAdminFaq(
          res.data
            .filter((f) => f && f.is_active !== false && f.is_active !== 0 && f.question && f.answer)
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        );
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const FAQ_DATA = useMemo(
    () => (adminFaq.length > 0
      ? [{ category: 'الأسئلة الشائعة', items: adminFaq.map((f) => ({ q: renderLockDuration(f.question, shop.lockHours), a: renderLockDuration(f.answer, shop.lockHours) })) }]
      : buildFaqData({ shop, lang })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adminFaq, shop.lockHours, shop.address, shop.workingHours, lang]
  );
  const whatsappUrl = buildWhatsAppLink(outlet?.shopInfo?.whatsapp);
  const telUrl = buildTelLink(outlet?.shopInfo?.phone);
  const [searchQuery, setSearchQuery] = useState('');
  const [openItems, setOpenItems] = useState({});

  const toggleItem = (catIndex, itemIndex) => {
    const key = `${catIndex}-${itemIndex}`;
    setOpenItems((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const filteredData = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return FAQ_DATA;

    return FAQ_DATA.map((cat) => {
      const matchedItems = cat.items.filter(
        (item) => item.q.toLowerCase().includes(query) || item.a.toLowerCase().includes(query)
      );
      return {
        ...cat,
        items: matchedItems,
      };
    }).filter((cat) => cat.items.length > 0);
  }, [searchQuery, FAQ_DATA]);

  return (
    <div className={styles.pageWrapper}>
      <AppBar
        tone="navy"
        style={{ '--header-bottom': '36px' }}
        title="الأسئلة الشائعة"
        showBack={true}
        showCart={false}
      />
      <Page className={styles.container}>
      {/* Hero Header */}
      <header className={styles.heroHeader}>
        <div className={styles.iconCircle}>
          <HelpCircle size={32} className={styles.heroIcon} />
        </div>
        <h1 className={styles.title}>الأسئلة الشائعة</h1>
        <p className={styles.subtitle}>
          كل ما تحتاج معرفته عن آلية تثبيت الأسعار، السداد ببنكك، والاستلام والتوصيل.
        </p>

        {/* Search Input */}
        <div className={styles.searchBox}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في الأسئلة الشائعة..."
            className={styles.searchInput}
            aria-label="البحث في الأسئلة الشائعة"
          />
        </div>
      </header>

      {/* Highlights Row */}
      <div className={styles.highlightsGrid}>
        <div className={styles.highlightCard}>
          <Clock size={20} className={styles.highlightIcon} />
          <div>
            <h3 className={styles.highlightTitle}>تثبيت السعر</h3>
            <p className={styles.highlightDesc}>يبقى السعر ثابتًا بعد تأكيد الطلب.</p>
          </div>
        </div>

        <div className={styles.highlightCard}>
          <ShieldCheck size={20} className={styles.highlightIcon} />
          <div>
            <h3 className={styles.highlightTitle}>استلام مباشر</h3>
            <p className={styles.highlightDesc}>استلام الجهاز من المحل مباشرة.</p>
          </div>
        </div>

        <div className={styles.highlightCard}>
          <MapPin size={20} className={styles.highlightIcon} />
          <div>
            <h3 className={styles.highlightTitle}>{shop.address}</h3>
            <p className={styles.highlightDesc}>{shop.workingHours}</p>
          </div>
        </div>
      </div>

      {/* FAQ Accordion List */}
      <div className={styles.faqList}>
        {filteredData.length === 0 ? (
          <div className={styles.noResults}>
            <p>لا توجد نتائج مطابقة لبحثك عن «{searchQuery}»</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className={styles.clearSearchBtn}
            >
              عرض جميع الأسئلة
            </button>
          </div>
        ) : (
          filteredData.map((cat, catIdx) => (
            <section key={catIdx} className={styles.categorySection}>
              <h2 className={styles.categoryTitle}>{cat.category}</h2>
              <div className={styles.itemsGroup}>
                {cat.items.map((item, itemIdx) => {
                  const key = `${catIdx}-${itemIdx}`;
                  const isOpen = !!openItems[key] || searchQuery.trim().length > 0;

                  return (
                    <article key={itemIdx} className={styles.accordionItem}>
                      <button
                        type="button"
                        onClick={() => toggleItem(catIdx, itemIdx)}
                        className={styles.accordionHeader}
                        aria-expanded={isOpen}
                      >
                        <span className={styles.questionText}>{item.q}</span>
                        <ChevronDown
                          size={18}
                          className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                        />
                      </button>

                      {isOpen && (
                        <div className={styles.accordionBody}>
                          <p className={styles.answerText}>{item.a}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Support Card */}
      <div className={styles.supportCard}>
        <div className={styles.supportInfo}>
          <h3 className={styles.supportTitle}>هل لديك سؤال آخر؟</h3>
          <p className={styles.supportDesc}>
            فريق المتجر متاح خلال ساعات العمل للإجابة عن استفساراتك.
          </p>
        </div>

        <div className={styles.supportActions}>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappBtn}
            >
              <MessageCircle size={16} />
              <span>تواصل عبر واتساب</span>
            </a>
          )}

          {telUrl && (
            <a href={telUrl} className={styles.callBtn}>
              <Phone size={16} />
              <span>اتصل بالمحل</span>
            </a>
          )}
        </div>
      </div>
    </Page>
    </div>
  );
}
