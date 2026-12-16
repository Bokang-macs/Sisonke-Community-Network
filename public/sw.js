/* Sisonke Community Network — Offline-First Service Worker */
const CACHE_NAME = 'sisonke-pwa-v25';
const BASE = '__SISONKE_SW_BASE__'.startsWith('__') ? '' : '__SISONKE_SW_BASE__';
const PUB = '__SISONKE_SW_PUBLIC__'.startsWith('__') ? '' : '__SISONKE_SW_PUBLIC__';

const APP_SHELL = [
  `${BASE}/`,
  `${PUB}/offline.html`,
  `${BASE}/manifest.php`,
  `${PUB}/css/styles.css`,
  `${PUB}/css/enhancements.css`,
  `${PUB}/css/communityHub.css`,
  `${PUB}/css/identitySystem.css`,
  `${PUB}/css/opportunityNotifications.css`,
  `${PUB}/css/communitySupport.css`,
  `${PUB}/css/aiWorkspace.css`,
  `${PUB}/css/responsive.css`,
  `${PUB}/js/africaGeo.js`,
  `${PUB}/js/googleMapsConfirm.js`,
  `${PUB}/js/registrationWizard.js`,
  `${PUB}/js/settingsHub.js`,
  `${PUB}/js/adminIdentity.js`,
  `${PUB}/js/aiWorkspace.js`,
  `${PUB}/js/opportunityNotifications.js`,
  `${PUB}/js/communitySupport.js`,
  `${PUB}/js/offlineDrafts.js`,
  `${PUB}/js/connectionsHub.js`,
  `${PUB}/js/liveMotion.js`,
  `${PUB}/js/app.js`,
  `${PUB}/js/profileLock.js`,
  `${PUB}/js/aiHelper.js`,
  `${PUB}/js/roleGuide.js`,
  `${PUB}/js/enhancements.js`,
  `${PUB}/js/communityHub.js`,
  `${PUB}/js/i18n.js`,
  `${PUB}/pwa-192x192.png`,
  `${PUB}/pwa-512x512.png`,
  `${PUB}/apple-touch-icon.png`,
  `${PUB}/assets/images/logo.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL.map((url) =>
          cache.add(url).catch(() => undefined)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const routeParam = url.searchParams.get('route') || '';
  const effectivePath = routeParam || url.pathname;

  if (
    effectivePath.includes('/api/notifications/stream') ||
    effectivePath.includes('/api/auth/') ||
    effectivePath.includes('/file.php') ||
    effectivePath.includes('/api/uploads')
  ) {
    return;
  }

  if (
    effectivePath.includes('/api/schemes') ||
    effectivePath.includes('/api/workflow/requests')
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static files: answer instantly from cache, refresh the cache in the background.
  // (index.php already stamps every css/js URL with ?v=<mtime>, so a new release is fetched fresh.)
  if (/\.(?:css|js|png|jpe?g|webp|svg|ico|woff2?)$/i.test(url.pathname) && !routeParam) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => undefined);
            return res;
          })
          .catch(() => cached || Response.error());
        return cached || network;
      })
    );
    return;
  }

  if (!url.pathname.includes('/api/') && !routeParam.startsWith('/api/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return (await caches.match(`${PUB}/offline.html`)) || Response.error();
          }
          return Response.error();
        })
    );
  }
});
