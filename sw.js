/* Service worker — offline app shell for DevTools Pro.
   Strategy (mode-agnostic: works for the bundled dist/ and the 78-script source tree):
   - Navigations: network-first, cache fallback (ignoreSearch), so offline
     reloads serve the last-seen HTML which references cached assets.
   - Same-origin static GET: cache-first with background revalidation;
     hashed assets stay immutable, plain scripts refresh while online.
   - /api/* and cross-origin requests are never cached (serverless results
     are dynamic; CORS proxy traffic must stay fresh). */
'use strict';

const VERSION = 'v2';
const STATIC_CACHE = 'devtools-static-' + VERSION;
const NAV_CACHE = 'devtools-nav-' + VERSION;

self.addEventListener('install', function () {
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            const keep = [STATIC_CACHE, NAV_CACHE];
            return Promise.all(keys
                .filter(function (key) { return keep.indexOf(key) === -1; })
                .map(function (key) { return caches.delete(key); }));
        }).then(function () { return self.clients.claim(); })
    );
});

function isStaticGet(request, url) {
    if (request.method !== 'GET') return false;
    if (url.origin !== self.location.origin) return false;
    if (url.pathname.indexOf('/api/') === 0) return false;
    return true;
}

self.addEventListener('fetch', function (event) {
    const request = event.request;
    const url = new URL(request.url);
    if (!isStaticGet(request, url)) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).then(function (response) {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(NAV_CACHE).then(function (cache) { return cache.put(request, copy); });
                }
                return response;
            }).catch(function () {
                return caches.match(request, { ignoreSearch: true }).then(function (cached) {
                    if (cached) return cached;
                    return caches.match(new URL('.', self.location.href).href);
                }).then(function (cached) {
                    if (cached) return cached;
                    return Response.error();
                });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(function (cached) {
            const network = fetch(request).then(function (response) {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(STATIC_CACHE).then(function (cache) { return cache.put(request, copy); });
                }
                return response;
            }).catch(function () {
                return fetch(request).then(function (response) {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(STATIC_CACHE).then(function (cache) { return cache.put(request, copy); });
                    }
                    return response;
                }).catch(function () { return cached; });
            });
            return cached || network;
        })
    );
});
