import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { productsApi } from '../../api/products';
import ProductCard from '../../components/products/ProductCard';
import { PromoCarousel } from '../../components/promo/PromoCarousel';
import { ProductCardSkeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import AppBar from '../../components/common/AppBar';
import { useOutletContext } from 'react-router-dom';
import styles from './OffersPage.module.css';

/** العروض الحالية: promo carousel plus every product whose old price is higher than its price (API ?deal=1). */
export default function OffersPage() {
  const navigate = useNavigate();
  const ctx = useOutletContext() || {};
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    setProducts(null);
    try {
      const res = await productsApi.getProducts({ deal: 1, per_page: 24 });
      setProducts(res.data || []);
    } catch (err) {
      setError(err.message || 'تعذر تحميل العروض');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <AppBar tone="navy" title="العروض الحالية" showBack backTo="/" showCart />
      <Page className={styles.container}>
        <h1 className={styles.title}>العروض الحالية</h1>
        <PromoCarousel placement="home_hero" whatsapp={ctx.shopInfo?.whatsapp} />
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : products === null ? (
          <div className={styles.grid}>
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="لا توجد عروض حاليًا"
            description="تصفّح المتجر لتجد أحدث الأجهزة."
            actionLabel="تصفّح المتجر"
            onAction={() => navigate('/products')}
          />
        ) : (
          <div className={styles.grid}>
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
      </Page>
    </div>
  );
}
