const CACHE_NAME = 'itp-cache-v46';
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/materials.html',
    '/files.html',
    '/news.html',
    '/announcements.html',
    '/schedule.html',
    '/services.html',
    '/favorites.html',
    '/about.html',
    '/offline.html',
    '/404.html',
    '/css/variables.css',
    '/css/reset.css',
    '/css/main.css',
    '/css/components.css',
    '/css/responsive.css',
    '/css/pages.css',
    '/css/news.css',
    '/css/schedule.css',
    '/css/whats-new.css',
    '/css/toast.css',
    '/js/config.js',
    '/js/api.js',
    '/js/cache.js',
    '/js/error-handler.js',
    '/js/toast.js',
    '/js/i18n.js',
    '/js/lang-switcher.js',
    '/js/preview.js',
    '/js/ui.js',
    '/js/main.js',
    '/js/materials.js',
    '/js/files.js',
    '/js/news.js',
    '/js/announcements.js',
    '/js/schedule.js',
    '/js/favorites.js',
    '/js/favorites-page.js',
    '/js/pwa.js',
    '/js/spa.js',
    '/js/layout.js',
    '/js/whats-new.js',
    '/manifest.json'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null))
        ))
    );
    self.clients.claim();
});

self.addEventListener('fetch', (e) => {
    const reqUrl = e.request.url;
    if (
        reqUrl.includes('script.google.com') ||
        reqUrl.includes('macros/echo') ||
        reqUrl.includes('api.telegram.org') ||
        reqUrl.includes('workers.dev') ||
        reqUrl.includes('/api/') ||
        reqUrl.includes('admin.html') ||
        reqUrl.includes('admin-upload.html') ||
        e.request.method !== 'GET'
    ) {
        return;
    }

    if (e.request.destination === 'document') {
        e.respondWith(
            fetch(e.request)
                .then((networkResponse) => {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
                    return networkResponse;
                })
                .catch(() => caches.match(e.request).then((c) => c || caches.match('/offline.html')))
        );
        return;
    }

    if (e.request.destination === 'style' || e.request.destination === 'script' || e.request.destination === 'font') {
        e.respondWith(
            caches.match(e.request).then((cachedResponse) => {
                const fetchPromise = fetch(e.request).then((networkResponse) => {
                    if (networkResponse && networkResponse.ok) {
                        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, networkResponse.clone()));
                    }
                    return networkResponse;
                }).catch(() => cachedResponse);
                return cachedResponse || fetchPromise;
            })
        );
        return;
    }

    e.respondWith(
        caches.match(e.request).then((cachedResponse) => cachedResponse || fetch(e.request))
    );
});
