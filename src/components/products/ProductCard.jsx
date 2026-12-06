import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Check, Heart } from 'lucide-react';
import { getProductImageUrl, getConditionLabel } from '../../utils/formatters';
import { getProductUrl } from '../../utils/productUrl';
import { useCart } from '../../context/CartContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useToast } from '../../context/ToastContext';
import { t } from '../../content/ar';
import { t as copy } from '../../utils/strings';
import ProductImage from '../common/ProductImage';
import { imageSources } from '../../utils/imageVariants';
import Price from '../common/Price';
import LatinText from '../common/LatinText';
import { triggerHaptic } from '../../utils/haptics';
import styles from './ProductCard.module.css';

/**
 * Extract 1-3 quick spec strings from product
 */
function getQuickSpecs(product) {
  if (product.specs && Array.isArray(product.specs) && product.specs.length > 0) {
    return product.specs
      .slice(0, 3)
      .map((s) => s.spec_value || s.value)
      .filter(Boolean);
  }
  const pills = [];
  if (product.cpu) pills.push(product.cpu);
  if (product.ram) pills.push(product.ram);
  if (product.storage) pills.push(product.storage);
  if (pills.length === 0 && product.short_description) {
    const parts = product.short_description.split(/[,·|]/);
    parts.forEach((p) => {
      const trimmed = p.trim();
      if (trimmed && pills.length < 3) pills.push(trimmed);
    });
  }
  return pills.slice(0, 3);
}

export default function ProductCard({ product, index, style = {} }) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { toggleFavorite, isFavorite } = useFavorites();
  const { success } = useToast();
  const [isAdded, setIsAdded] = useState(false);

  if (!product) return null;

  const fav = isFavorite(product.id);
  const condition = getConditionLabel(product.condition);
  const isNew = String(product.condition || '').toLowerCase() === 'new' || (condition && condition.includes('جديد'));
  const isOutOfStock =
    product.stock_status === 'out_of_stock' ||
    (product.stock_quantity !== undefined && product.stock_quantity <= 0);
  // the 480 px WebP variant (about 23 KB) before the JPEG thumbnail (about 36 KB): same size on a card
  const imageUrl = (product.image ? imageSources(product.image).thumb : null) || getProductImageUrl(
    product.thumb_url ||
    product.image?.thumb_path ||
    product.primary_image ||
    product.image?.path ||
    product.primary_image_url
  );
  const quickSpecs = getQuickSpecs(product);
  const descriptionText = product.short_description || (quickSpecs.length > 0 ? quickSpecs.join(' · ') : '');

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    addItem(product, 1);
    triggerHaptic(10);
    setIsAdded(true);

    success({
      title: copy('cart.added'),
      action: {
        label: copy('cart.view'),
        onClick: () => navigate('/cart'),
      },
      dedupeKey: `cart-${product.id}`,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wex:cart-bump'));
    }

    setTimeout(() => {
      setIsAdded(false);
    }, 700);
  };

  const itemIndex = typeof index === 'number' ? Math.min(index, 8) : 0;

  const left = Number(product.stock_quantity);
  const stockKey = !isOutOfStock && Number.isFinite(left) && left >= 1 && left <= 2 ? `stock.left.${left}` : null;

  return (
    <article
      className={styles.card}
      style={{ '--i': itemIndex, ...style }}
    >
      {/* Media: 4:3 photo. Heart top-start, condition top-end, stock chip bottom-start (only when 2 or fewer
          are left), the add button sits in the card body (bottom end, beside the price), never on the photo. */}
      <div className={styles.imageContainer}>
        <Link to={getProductUrl(product)} className={styles.mediaLink} tabIndex={-1} aria-hidden="true">
          <div className={styles.imageInner}>
            <ProductImage
              src={imageUrl}
              alt=""
              type={product.type || 'laptop'}
              size={58}
              stroke="var(--wex-gray-400)"
              strokeWidth={1.3}
              className={styles.image}
              fallbackClassName={styles.svgWrapper}
            />
          </div>
        </Link>

        {condition && (
          <span className={`${styles.cardBadge} ${isNew ? styles.badgeNew : styles.badgeUsed}`}>
            {condition}
          </span>
        )}

        <button
          type="button"
          className={`${styles.favBtn} ${fav ? styles.favBtnActive : ''}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerHaptic(10);
            toggleFavorite(product);
          }}
          aria-label={fav ? 'إزالة من المفضلة' : 'حفظ'}
          title={fav ? 'إزالة من المفضلة' : 'حفظ'}
        >
          <Heart
            size={16}
            strokeWidth={2}
            fill={fav ? 'var(--wex-danger)' : 'none'}
            color={fav ? 'var(--wex-danger)' : 'var(--wex-navy)'}
          />
        </button>

        {stockKey && <span className={styles.stockChip}>{copy(stockKey)}</span>}

        {isOutOfStock && (
          <div className={styles.unavailableOverlay}>
            <span className={styles.unavailablePill}>{t('product.outOfStock', 'غير متوفر حاليًا')}</span>
          </div>
        )}

      </div>

      <Link to={getProductUrl(product)} className={styles.cardLink}>
        <div className={styles.info}>
          <h3 className={styles.name} title={product.name} dir="auto">
            <LatinText>{product.name}</LatinText>
          </h3>

          {descriptionText && (
            <p className={styles.description} dir="auto">
              {descriptionText}
            </p>
          )}

          {/* The price has its own row and is never truncated */}
          <div className={styles.priceRow}>
            <Price value={product.price_sdg} size="md" tone="navy" />
            {Number(product.compare_at_sdg) > Number(product.price_sdg) ? (
              <Price value={product.compare_at_sdg} size="xs" tone="inherit" strike />
            ) : null}
          </div>
        </div>
      </Link>

      {!isOutOfStock && (
        <button
          type="button"
          onClick={handleAddToCart}
          className={`${styles.addCartBtn} ${isAdded ? styles.addedBtn : ''}`}
          aria-label={isAdded ? copy('cart.added') : `${copy('product.addToCart')}: ${product.name}`}
          title={copy('product.addToCart')}
          disabled={isAdded}
        >
          {isAdded ? <Check size={20} strokeWidth={2.25} aria-hidden="true" /> : <ShoppingCart size={19} strokeWidth={2} aria-hidden="true" />}
        </button>
      )}
    </article>
  );
}
