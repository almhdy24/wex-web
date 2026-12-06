import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import {
  hasFocusedVisibleClient,
  parsePushPayload,
  routeForPush,
  validateSameOriginUrl,
} from './utils/swPushHelpers';
import { cacheName, staleCacheNames } from './utils/swCaches';

// Injected at build time by vite.config.js (package version + commit); 'dev' in the dev server.
/* global __WEX_BUILD_ID__ */
const BUILD_ID = typeof __WEX_BUILD_ID__ !== 'undefined' ? __WEX_BUILD_ID__ : 'dev';

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

// Drop runtime caches left by previous builds (and the old unversioned names).
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(staleCacheNames(names, BUILD_ID).map((n) => caches.delete(n)));
    })()
  );
});

// SPA Navigation fallback (never intercept /api/)
const navigationHandler = createHandlerBoundToURL('/index.html');
registerRoute(
  new NavigationRoute(navigationHandler, {
    denylist: [/^\/api\//],
  })
);

// Explicitly NEVER cache authenticated API routes (orders, admin, payment proofs, profile, push, notifications)
registerRoute(
  ({ request, url }) => {
    if (request.mode === 'navigate') return false;
    const pathname = url.pathname;
    if (!pathname.startsWith('/api/')) return false;
    return (
      pathname.includes('/admin') ||
      pathname.includes('/me') ||
      pathname.includes('/account') ||
      pathname.includes('/orders') ||
      pathname.includes('/payment-proof') ||
      pathname.includes('/push/') ||
      pathname.includes('/notifications')
    );
  },
  new NetworkOnly()
);

// Health check of the network monitor: never cached, a cached 204 would hide a dead server.
registerRoute(({ url }) => url.pathname.endsWith('/api/v1/health'), new NetworkOnly());

// Banners: always the network (the API answers max-age=0 + ETag), never a stale copy.
registerRoute(({ url }) => url.pathname.startsWith('/api/v1/promotions'), new NetworkOnly());

// Products carry prices and stock: network first (fresh when online), short cache fallback
// only for slow/offline connections. Never hours-old prices.
const PRODUCT_CACHE_MAX_AGE_SECONDS = 10 * 60;
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/v1/products'),
  new NetworkFirst({
    cacheName: cacheName(BUILD_ID, 'catalog-products'),
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: PRODUCT_CACHE_MAX_AGE_SECONDS }),
      new CacheableResponsePlugin({ statuses: [200] }),
    ],
  })
);

// Categories/brands change rarely: instant from cache, refreshed in the background.
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/v1/categories') || url.pathname.startsWith('/api/v1/brands'),
  new StaleWhileRevalidate({
    cacheName: cacheName(BUILD_ID, 'catalog-taxonomy'),
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 }),
      new CacheableResponsePlugin({ statuses: [200] }),
    ],
  })
);

// Public shop metadata
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/v1/shop'),
  new NetworkFirst({
    cacheName: cacheName(BUILD_ID, 'public-api'),
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// Self-hosted fonts (WOFF2 subsets): cached when first used, never precached (Round C.7)
registerRoute(
  ({ url }) => url.pathname.startsWith('/fonts/'),
  new CacheFirst({
    cacheName: cacheName(BUILD_ID, 'fonts'),
    plugins: [new ExpirationPlugin({ maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 })],
  })
);

// Public product images
registerRoute(
  ({ url }) => url.pathname.startsWith('/uploads/products/'),
  new StaleWhileRevalidate({
    cacheName: cacheName(BUILD_ID, 'product-images'),
    plugins: [
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 }),
    ],
  })
);

// Push notification handler
self.addEventListener('push', (event) => {
  const raw = event.data ? event.data.text() : '';
  const { title, options } = parsePushPayload(raw);

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      if (hasFocusedVisibleClient(windowClients)) {
        // App is focused and visible: show in-app Toast and refresh unread count instead of OS notification
        for (const client of windowClients) {
          client.postMessage({
            type: 'WEX_PUSH_FOREGROUND',
            payload: { title, ...options },
          });
        }
        return;
      }

      await self.registration.showNotification(title, options);

      // Update app badge if supported
      if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
        try {
          await self.navigator.setAppBadge();
        } catch {
          // ignore badge errors
        }
      }
    })()
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetPath = validateSameOriginUrl(routeForPush(data), self.location.origin);
  const notificationId = data.notificationId || data.notification_id || null;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      let targetClient = null;
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          targetClient = client;
          break;
        }
      }

      if (targetClient) {
        await targetClient.focus();
        if ('navigate' in targetClient) {
          try {
            await targetClient.navigate(targetPath);
          } catch {
            targetClient.postMessage({
              type: 'WEX_PUSH_NAVIGATE',
              url: targetPath,
              notificationId,
            });
          }
        } else {
          targetClient.postMessage({
            type: 'WEX_PUSH_NAVIGATE',
            url: targetPath,
            notificationId,
          });
        }
      } else if (self.clients.openWindow) {
        await self.clients.openWindow(targetPath);
      }

      // Notify open clients to mark read & refresh unread count
      const refreshedClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of refreshedClients) {
        client.postMessage({
          type: 'WEX_PUSH_CLICKED',
          url: targetPath,
          notificationId,
        });
      }
    })()
  );
});

// Resubscribe on pushsubscriptionchange
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const oldOpts = event.oldSubscription?.options;
        const newSub = oldOpts
          ? await self.registration.pushManager.subscribe(oldOpts)
          : null;

        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of windowClients) {
          client.postMessage({
            type: 'WEX_PUSH_SUBSCRIPTION_CHANGE',
            subscription: newSub ? newSub.toJSON() : null,
          });
        }
      } catch {
        // will be re-synced on next app start
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'SET_APP_BADGE' && self.navigator) {
    const count = Number(event.data.count || 0);
    if (count > 0 && typeof self.navigator.setAppBadge === 'function') {
      self.navigator.setAppBadge(count).catch(() => {});
    } else if (count === 0 && typeof self.navigator.clearAppBadge === 'function') {
      self.navigator.clearAppBadge().catch(() => {});
    }
  }
});


// No offline page and no message of our own: the service worker never speaks for the network.
// A failed request stays a failed request; the page decides what to show (src/net).
setCatchHandler(async () => Response.error());
