const CACHE = 'warsh-tahrirat-v45';
const ASSETS = [
    './',
    './index.html',
    './app.js',
    './style.css',
    './manifest.webmanifest',
    './naskh.woff',
    './amiri.woff',
    './quran.woff',
    './kufi.woff',
    './ruqaa.woff',
    './sans.woff',
    './sans-bold.woff',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './icon-192-egg.png',
    './icon-512-egg.png',
    './icon-maskable-512-egg.png',
    './manifest-egg.webmanifest',
    './icon-192-frame.png',
    './icon-512-frame.png',
    './icon-maskable-512-frame.png',
    './manifest-frame.webmanifest',
    './icon-192-seal.png',
    './icon-512-seal.png',
    './icon-maskable-512-seal.png',
    './manifest-seal.webmanifest',
    './icon-192-mihrab.png',
    './icon-512-mihrab.png',
    './icon-maskable-512-mihrab.png',
    './manifest-mihrab.webmanifest',
    './icon-192-teal.png',
    './icon-512-teal.png',
    './icon-maskable-512-teal.png',
    './manifest-teal.webmanifest'
];

self.addEventListener('install', (event) => {
    // cache: 'reload' so the new copy is fetched from the server, not from the browser's HTTP cache
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
            .then(() => self.clients.matchAll({ type: 'window' }))
            .then((clients) => {
                for (const client of clients) {
                    // one automatic reload so an updated build shows without the user clearing anything
                    client.navigate(client.url).catch(() => {});
                }
            })
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // network first: online always gets the current build, offline falls back to the stored copy
    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(request).then((cached) => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
});
