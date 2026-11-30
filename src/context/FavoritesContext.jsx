import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from './AuthContext';
import { CartContext } from './CartContext';
import { ToastContext } from './ToastContext';
import LatinText from '../components/common/LatinText';
import { t } from '../content/ar';
import { wishlistApi } from '../api/catalog';
import { planWishlistMerge, mergeSummary } from '../utils/wishlistMerge';

export const FavoritesContext = createContext(null);

const GUEST_STORAGE_KEY = 'wex_guest_favorites';
const LEGACY_STORAGE_KEY = 'wex_favorite_items';

function loadFromStorage(key) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage(key, items) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

/** Guest + legacy lists, in storage order (guest wins over legacy for the same id). */
function loadGuestItems() {
  const seen = new Set();
  const out = [];
  for (const p of [...loadFromStorage(GUEST_STORAGE_KEY), ...loadFromStorage(LEGACY_STORAGE_KEY)]) {
    if (p && p.id && !seen.has(String(p.id))) {
      seen.add(String(p.id));
      out.push(p);
    }
  }
  return out;
}

function clearGuestStorage() {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Wishlist. Guests: localStorage only. Signed in: the server list (GET /wishlist) is the truth, changes are
 * optimistic and rolled back on failure. On sign-in the guest list is merged into the account once
 * (planWishlistMerge caps the number of requests), then the guest storage is cleared.
 */
export function FavoritesProvider({ children }) {
  const auth = useContext(AuthContext);
  const cart = useContext(CartContext);
  const toast = useContext(ToastContext);

  const user = auth?.user || null;
  const addItem = cart?.addItem;
  const success = toast?.success;
  const info = toast?.info;
  const apiError = toast?.apiError;

  const userId = user?.id || null;
  // The user object can exist a render before the access token reaches the API client: wait for the token,
  // otherwise GET /wishlist goes out without credentials (401 in the console, then a wasted refresh and retry).
  const hasToken = Boolean(auth?.accessToken);
  const mergedForRef = useRef(null);

  const [favorites, setFavorites] = useState(() => loadGuestItems());
  const [syncing, setSyncing] = useState(false);

  // Sign-in: load the server list, merge the guest list once. Sign-out: back to the guest list.
  useEffect(() => {
    if (!userId) {
      mergedForRef.current = null;
      setFavorites(loadGuestItems());
      return undefined;
    }
    if (!hasToken) return undefined;
    if (mergedForRef.current === userId) return undefined;
    mergedForRef.current = userId;
    let cancelled = false;
    let finished = false;
    setSyncing(true);
    (async () => {
      try {
        const res = await wishlistApi.list();
        const serverItems = Array.isArray(res?.data?.items) ? res.data.items : [];
        const plan = planWishlistMerge(serverItems, loadGuestItems());
        const added = [];
        let failed = false;
        for (const p of plan.toAdd) {
          if (cancelled) return;
          try {
            await wishlistApi.add(p.id);
            added.push(p);
          } catch {
            failed = true;
            break; // stop on the first failure: no request storm, the rest merges on the next sign-in
          }
        }
        if (cancelled) return;
        setFavorites([...serverItems, ...added]);
        if (added.length > 0 && (plan.remaining > 0 || failed)) info?.(mergeSummary({ added: added.length, remaining: plan.remaining + (plan.toAdd.length - added.length) }));
        if (!failed && plan.skipped === 0) clearGuestStorage();
        else saveToStorage(GUEST_STORAGE_KEY, loadGuestItems().filter((p) => !added.some((a) => a.id === p.id)));
      } catch {
        if (cancelled) return;
        mergedForRef.current = null; // allow a retry on the next mount
        // Secondary load: a failure never toasts; the guest list stays and the sync retries on the next mount.
      } finally {
        finished = true;
        if (!cancelled) setSyncing(false);
      }
    })();
    return () => {
      cancelled = true;
      if (!finished) mergedForRef.current = null; // interrupted (re-mount): sync again
    };
  // apiError is stable per provider; only the user decides when to sync.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, hasToken]);

  const isFavorite = useCallback(
    (productId) => {
      if (!productId) return false;
      return favorites.some((p) => String(p.id) === String(productId));
    },
    [favorites]
  );

  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;

  /** Applies a list change locally (guests persist it) and returns the previous list for rollback. */
  const applyLocal = useCallback((next) => {
    const prev = favoritesRef.current;
    favoritesRef.current = next;
    setFavorites(next);
    if (!userId) saveToStorage(GUEST_STORAGE_KEY, next);
    return prev;
  }, [userId]);

  const rollback = useCallback((prev) => {
    favoritesRef.current = prev;
    setFavorites(prev);
    if (!userId) saveToStorage(GUEST_STORAGE_KEY, prev);
  }, [userId]);

  const addFavorite = useCallback(
    (product) => {
      if (!product || !product.id) return;
      if (favoritesRef.current.some((p) => String(p.id) === String(product.id))) return;
      const prev = applyLocal([product, ...favoritesRef.current]);
      success({
        title: t('toast.addedToFavoritesTitle', 'أُضيف إلى المفضلة'),
        detail: <LatinText>{product.name}</LatinText>,
        dedupeKey: `fav-${product.id}`,
      });
      if (userId) {
        wishlistApi.add(product.id).catch((err) => {
          rollback(prev);
          apiError?.(err, 'تعذر حفظ الجهاز في المفضلة. أعد المحاولة.');
        });
      }
    },
    [success, apiError, applyLocal, rollback, userId]
  );

  const removeFavorite = useCallback(
    (productId, silent = false) => {
      if (!productId) return;
      const target = favoritesRef.current.find((p) => String(p.id) === String(productId));
      if (!target) return;
      const prev = applyLocal(favoritesRef.current.filter((p) => String(p.id) !== String(productId)));
      if (!silent) {
        info({
          title: 'أُزيل من المفضلة',
          detail: <LatinText>{target.name}</LatinText>,
          dedupeKey: `fav-rem-${productId}`,
        });
      }
      if (userId) {
        wishlistApi.remove(productId).catch((err) => {
          rollback(prev);
          apiError?.(err, 'تعذر إزالة الجهاز من المفضلة. أعد المحاولة.');
        });
      }
    },
    [info, apiError, applyLocal, rollback, userId]
  );

  const toggleFavorite = useCallback(
    (product) => {
      if (!product || !product.id) return;
      if (isFavorite(product.id)) {
        removeFavorite(product.id);
      } else {
        addFavorite(product);
      }
    },
    [isFavorite, addFavorite, removeFavorite]
  );

  const clearFavorites = useCallback(() => {
    const ids = favoritesRef.current.map((p) => p.id);
    const prev = applyLocal([]);
    info('تم إفراغ قائمة الأجهزة المفضلة');
    if (userId) {
      // sequential and bounded by the list size (max 200): no parallel burst
      (async () => {
        for (const id of ids) {
          try {
            await wishlistApi.remove(id);
          } catch (err) {
            rollback(prev.filter((p) => ids.indexOf(p.id) >= ids.indexOf(id)));
            apiError?.(err, 'تعذر إفراغ المفضلة بالكامل. أعد المحاولة.');
            return;
          }
        }
      })();
    }
  }, [applyLocal, rollback, info, apiError, userId]);

  // Move a single product from wishlist directly to cart
  const moveToCart = useCallback(
    (product, removeAfterMove = true) => {
      if (!product || !product.id) return;
      const isOutOfStock =
        product.stock_status === 'out_of_stock' ||
        (product.stock_quantity !== undefined && product.stock_quantity <= 0);

      if (isOutOfStock) {
        info('هذا الجهاز غير متوفر حالياً لإضافته للسلة');
        return;
      }

      addItem(product, 1);
      if (removeAfterMove) {
        removeFavorite(product.id, true);
      }

      success({
        title: 'تم نقل الجهاز إلى سلة المشتريات',
        detail: <LatinText>{product.name}</LatinText>,
        dedupeKey: `fav-cart-${product.id}`,
      });
    },
    [addItem, removeFavorite, success, info]
  );

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        favoriteCount: favorites.length,
        syncing,
        isFavorite,
        toggleFavorite,
        addFavorite,
        removeFavorite,
        clearFavorites,
        moveToCart,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    return {
      favorites: [],
      favoriteCount: 0,
      isFavorite: () => false,
      toggleFavorite: () => {},
      addFavorite: () => {},
      removeFavorite: () => {},
      clearFavorites: () => {},
      moveToCart: () => {},
    };
  }
  return ctx;
}
