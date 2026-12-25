const BUILD = "1010";
const VERSION = 'warsh-tahrirat-v1010';
const SHELL_CACHE = 'warsh-shell-v' + BUILD;
const DATA_CACHE = 'warsh-data-v1';
const BOOK_CACHE = 'warsh-books-v1';
const PART_CACHE = 'warsh-bookparts-v1';
const BOOKS = ['./assets/thamar.pdf', './assets/ablagh.pdf'];
const SHELL = [
    './',
    './index.html',
    './app.js',
    './style.css',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
    // التفعيل الفوري: من غير ما نستنى المستخدم يقفل كل الصفحات
    self.skipWaiting();
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(
            keys.filter((key) => key.indexOf('warsh-shell-') === 0 && key !== SHELL_CACHE).map((key) => caches.delete(key))
        );
        // الملفات اللي اتغيّرت في البيلد ده بتتشال من الكاش، عشان الصور والأحكام المعدّلة توصل للمستخدم القديم
        try {
            const res = await fetch('assets/imgchanged.json', { cache: 'no-store' });
            if (res.ok) {
                const list = await res.json();
                const cache = await caches.open(DATA_CACHE);
                let n = 0;
                for (const rel of list) {
                    const url = new URL(rel, self.location.origin).href;
                    if (await cache.delete(url)) n += 1;
                }
                if (n) console.log(`pruned ${n} changed assets`);
            }
        } catch (e) { /* offline: next activate */ }
        await self.clients.claim();
    })());
});

// الصفحة تطلب تفعيل النسخة الجديدة فورًا
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'skip-waiting') self.skipWaiting();
});

const isBook = (url) => /\/assets\/(thamar|ablagh)\.pdf$/.test(url.pathname);
const isWordImg = (url) => /\/assets\/farsh\/w\//.test(url.pathname);
const isData = (url) => /\/(assets\/farsh\/|assets\/usul\/|assets\/sakh\/|sharh_keys\.json$|wafi_groups\.json$|wafi_bayt_pages\.json$|precache\.json$)/.test(url.pathname);
const isShell = (url) => /\/(app\.js|style\.css|index\.html|sw\.js|manifest\.webmanifest|icon-[^/]*\.png)$/.test(url.pathname) || url.pathname === '/' || url.pathname.endsWith('/index.html');

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (isBook(url)) {
        event.respondWith(
            caches.open(BOOK_CACHE).then((cache) =>
                cache.match(request).then((hit) => hit || fetch(request).then((response) => {
                    if (response && response.status === 200) cache.put(request, response.clone()).catch(() => {});
                    return response;
                }))
            )
        );
        return;
    }

    if (isWordImg(url)) {
        // صور الكلمات ثابتة بالاسم: كاش أولًا عشان الكارت يفتح بالصورة على طول
        event.respondWith(
            caches.open(DATA_CACHE).then((cache) =>
                cache.match(request).then((hit) => hit || fetch(request).then((response) => {
                    if (response && response.status === 200) cache.put(request, response.clone()).catch(() => {});
                    return response;
                }))
            )
        );
        return;
    }

    if (isData(url)) {
        // شبكة الأول عشان البيانات ما تبقاش قديمة، والكاش بديل لما النت يقطع
        const dataKey = new Request(url.origin + url.pathname);
        event.respondWith(
            fetch(request, { cache: 'no-cache' }).then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const copy = response.clone();
                    caches.open(DATA_CACHE).then((cache) => cache.put(dataKey, copy)).catch(() => {});
                }
                return response;
            }).catch(() =>
                caches.open(DATA_CACHE).then((cache) => cache.match(dataKey).then((hit) => hit || caches.match(request)))
            )
        );
        return;
    }

    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const copy = response.clone();
                    const target = isShell(url) ? SHELL_CACHE : DATA_CACHE;
                    caches.open(target).then((cache) => cache.put(request, copy)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(request).then((cached) => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
});

function post(data) {
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage(data);
    });
}

async function readManifest() {
    try {
        const response = await fetch('precache.json', { cache: 'no-store' });
        if (!response.ok) return [];
        const manifest = await response.json();
        const files = Array.isArray(manifest.files) ? manifest.files : [];
        const sizes = (manifest.sizes && typeof manifest.sizes === 'object') ? manifest.sizes : {};
        const total = typeof manifest.total === 'number' ? manifest.total : 0;
        return { files, sizes, total };
    } catch {
        return { files: [], sizes: {}, total: 0 };
    }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOne(cache, url, retries = 4) {
    const key = new URL(url, self.location.origin).href;
    const cached = await cache.match(key);
    if (cached) {
        let n = 0;
        try {
            const h = cached.headers.get('content-length');
            n = h ? Number(h) : (await cached.clone().blob()).size;
        } catch { n = 0; }
        return { status: 'hit', bytes: n };
    }
    for (let attempt = 0; attempt <= retries; attempt += 1) {
        try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.status === 200) {
                let n = 0;
                try { const h = response.headers.get('content-length'); n = h ? Number(h) : 0; } catch { n = 0; }
                if (n > 0) {
                    await cache.put(key, response);
                } else {
                    const copy = response.clone();
                    await cache.put(key, response);
                    try { n = (await copy.blob()).size; } catch { n = 0; }
                }
                return { status: 'ok', bytes: n };
            }
            if (response && (response.status === 429 || response.status === 403)) {
                // احترام حد الطلبات: نستنى ونعيد المحاولة
                await sleep(4000 * (attempt + 1));
                continue;
            }
            return { status: 'fail', bytes: 0 };
        } catch {
            await sleep(1500 * (attempt + 1));
        }
    }
    return { status: 'fail', bytes: 0 };
}

// الأساس بس: ملفات قليلة، بهدوء، من غير ما نضرب حد الطلبات
async function precacheAll() {
    const manifest = await readManifest();
    const files = manifest.files;
    if (!files.length) {
        post({ type: 'precache-done', done: 0, total: 0 });
        return;
    }
    const cache = await caches.open(DATA_CACHE);
    const total = files.length;
    const sizes = manifest.sizes || {};
    const totalBytes = manifest.total || files.reduce((a, u) => a + (Number(sizes[u] || sizes[u.replace(/^\.\//, '')] || 0)), 0);
    let done = 0;
    let stored = 0;
    let bytesDone = 0;
    post({ type: 'precache-start', done: 0, total, bytesDone: 0, bytesTotal: totalBytes });
    for (const url of files) {
        const result = await fetchOne(cache, url);
        done += 1;
        bytesDone += Number(result.bytes) || 0;
        if (result.status === 'hit') stored += 1;
        if (done % 3 === 0 || done === total) post({ type: 'precache-progress', done, total, stored, bytesDone, bytesTotal: totalBytes });
        // الملف الموجود في الكاش ما بيستناش: التحميل بيكمّل من اللي اتخزن قبل كده
        if (result.status !== 'hit') await sleep(900);
    }
    post({ type: 'precache-done', done, total, bytesDone, bytesTotal: totalBytes });
}

// التحميل الكامل: اختياري وبضغط منخفض — ٤ ملفات كل دفعة ووقفة بينهم
async function precacheFull() {
    let files = [];
    let sizes = {};
    let totalBytes = 0;
    try {
        const response = await fetch('precache_full.json', { cache: 'no-store' });
        if (response.ok) {
            const manifest = await response.json();
            if (Array.isArray(manifest.files)) files = manifest.files;
            if (manifest.sizes && typeof manifest.sizes === 'object') sizes = manifest.sizes;
            if (typeof manifest.total === 'number') totalBytes = manifest.total;
        }
    } catch {
        /* هنبلّغ بالفشل تحت */
    }
    if (!files.length) {
        post({ type: 'full-done', done: 0, total: 0, failed: true });
        return;
    }
    const cache = await caches.open(DATA_CACHE);
    const total = files.length;
    if (!totalBytes) totalBytes = files.reduce((sum, url) => sum + (sizes[url] || 0), 0);
    const sizeOf = (url) => sizes[url] || 0;
    // نعرف الأول إيه اللي اتخزن فعلًا، عشان العدّاد يبدأ من الحقيقي مش من الصفر
    let stored = 0;
    let bytesDone = 0;
    for (const url of files) {
        if (await cache.match(new URL(url, self.location.origin).href)) { stored += 1; bytesDone += sizeOf(url); }
    }
    let done = stored;
    let failed = 0;
    post({ type: 'full-start', done, stored, total, bytesDone, bytesTotal: totalBytes });
    for (const url of files) {
        const result = await fetchOne(cache, url);
        if (result === 'hit') continue;
        done += 1;
        bytesDone += sizeOf(url);
        if (result === 'fail') failed += 1;
        if (done % 10 === 0 || done === total) post({ type: 'full-progress', done, total, failed, bytesDone, bytesTotal: totalBytes });
        // صور الكلمات صغيرة وكتير: بنحمّلها على طول من غير وقفة، والوقفة بتفضل لملفات البيانات
        const isImg = /\.png(\?|$)/.test(url);
        if (result !== 'hit' && !isImg) await sleep(900);
        else if (result !== 'hit' && isImg) await sleep(8);
    }
    post({ type: 'full-done', done, total, failed, bytesDone, bytesTotal: totalBytes });
}

async function savePartial(key, chunks, size) {
    try {
        const cache = await caches.open(PART_CACHE);
        await cache.put(key, new Response(new Blob(chunks, { type: 'application/octet-stream' }), { headers: { 'Content-Type': 'application/octet-stream', 'X-Size': String(size) } }));
    } catch {
        /* مش مشكلة: هنعيد المحاولة */
    }
}

async function downloadBook(url, index, count) {
    const cache = await caches.open(BOOK_CACHE);
    if (await cache.match(url)) {
        post({ type: 'book-done', url, cached: true });
        return;
    }
    const partKey = new Request(self.location.origin + '/__part__' + url.replace('./', '/'));
    const partCache = await caches.open(PART_CACHE);
    let have = 0;
    let chunks = [];
    const saved = await partCache.match(partKey);
    if (saved) {
        const buffer = await saved.arrayBuffer();
        if (buffer.byteLength) {
            chunks = [new Uint8Array(buffer)];
            have = buffer.byteLength;
        }
    }
    try {
        const headers = have ? { Range: `bytes=${have}-` } : {};
        const response = await fetch(url, { cache: 'no-store', headers });
        if (!response.ok && response.status !== 206) {
            post({ type: 'book-error', url, status: response.status });
            return;
        }
        let total = 0;
        const range = response.headers.get('content-range');
        if (range && /\/(\d+)$/.test(range)) total = Number(range.split('/').pop());
        else if (response.status === 206) total = 0;
        else {
            total = Number(response.headers.get('content-length') || 0);
            if (have) {
                chunks = [];
                have = 0;
                await partCache.delete(partKey);
            }
        }
        if (have && total && total !== have + Number(response.headers.get('content-length') || 0)) {
            // السيرفر رجّع نطاق مختلف: نبدأ من الأول
            chunks = [];
            have = 0;
            await partCache.delete(partKey);
        }
        const reader = response.body.getReader();
        let received = have;
        let lastReport = 0;
        let lastSave = have;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.length;
            if (received - lastReport > 256 * 1024) {
                lastReport = received;
                post({ type: 'book-progress', url, received, total, index, count });
            }
            if (received - lastSave > 2 * 1024 * 1024) {
                lastSave = received;
                await savePartial(partKey, chunks, received);
            }
        }
        const blob = new Blob(chunks, { type: 'application/pdf' });
        await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(blob.size) } }));
        await partCache.delete(partKey);
        post({ type: 'book-done', url, cached: true, size: blob.size, index, count });
    } catch {
        await savePartial(partKey, chunks, have + chunks.reduce((sum, chunk) => sum + chunk.length, 0));
        post({ type: 'book-error', url, status: 0 });
    }
}

async function booksAll() {
    const cache = await caches.open(BOOK_CACHE);
    const missing = [];
    for (const url of BOOKS) {
        if (!(await cache.match(url))) missing.push(url);
    }
    if (!missing.length) {
        post({ type: 'books-done', done: BOOKS.length, total: BOOKS.length });
        return;
    }
    post({ type: 'books-start', done: BOOKS.length - missing.length, total: BOOKS.length });
    let index = BOOKS.length - missing.length;
    for (const url of missing) {
        await downloadBook(url, index, BOOKS.length);
        index += 1;
        post({ type: 'books-progress-step', done: index, total: BOOKS.length });
    }
    post({ type: 'books-done', done: BOOKS.length, total: BOOKS.length });
}

self.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'precache') {
        event.waitUntil(precacheAll());
        return;
    }
    if (data.type === 'precache-full') {
        event.waitUntil(precacheFull());
        return;
    }
    if (data.type === 'precache-status') {
        event.waitUntil((async () => {
            const files = await readManifest();
            const cache = await caches.open(DATA_CACHE);
            const keys = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
            let done = 0;
            let sizes = {};
            let totalBytes = 0;
            try {
                const r = await fetch('precache_full.json', { cache: 'no-store' });
                if (r.ok) { const m = await r.json(); if (m.sizes) sizes = m.sizes; if (typeof m.total === 'number') totalBytes = m.total; }
            } catch { /* الحجم مش متاح */ }
            let bytesDone = 0;
            for (const url of files) {
                if (keys.has(new URL(url, self.location.origin).pathname)) { done += 1; bytesDone += sizes[url] || 0; }
            }
            if (!totalBytes) totalBytes = files.reduce((sum, url) => sum + (sizes[url] || 0), 0);
            const bookCache = await caches.open(BOOK_CACHE);
            let booksDone = 0;
            for (const url of BOOKS) {
                if (await bookCache.match(url)) booksDone += 1;
            }
            post({ type: 'precache-status', done, total: files.length, booksDone, booksTotal: BOOKS.length, bytesDone, bytesTotal: totalBytes });
        })());
        return;
    }
    if (data.type === 'book-status' || data.type === 'book-download') {
        const url = data.url;
        event.waitUntil((async () => {
            if (data.type === 'book-download') {
                await booksAll();
                return;
            }
            const cache = await caches.open(BOOK_CACHE);
            const hit = await cache.match(url);
            post({ type: 'book-status', url, cached: !!hit });
        })());
    }
});
