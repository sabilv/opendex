const CACHE_NAME = 'opendex-cache-v1';
const urlsToCache = [
    '/',
    'index.html',
    'styles.css', // Assuming you have a CSS file for your styling
    'script.js',  // Your main script file
    // Add paths to other critical static assets like fonts, icons, or logos
];

// -------------------------------------------------------------------------
// --- 1. INSTALLATION (Caching Assets) ---
// -------------------------------------------------------------------------
self.addEventListener('install', (event) => {
    console.log('[SW] 🛠️ Install event triggered. Caching static assets...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log(`[SW] ✅ Opened cache: ${CACHE_NAME}`);
                return cache.addAll(urlsToCache);
            })
            .then(() => {
                console.log('[SW] 📦 All core assets cached successfully.');
                // Force the new service worker to activate right away
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('[SW] ❌ Caching failed during install:', error);
            })
    );
});

// -------------------------------------------------------------------------
// --- 2. ACTIVATION (Cleaning up old caches) ---
// -------------------------------------------------------------------------
self.addEventListener('activate', (event) => {
    console.log('[SW] 🚀 Activate event triggered. Cleaning up old caches...');
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    // Delete any cache that is NOT the current cache name
                    if (cacheName !== CACHE_NAME) {
                        console.log(`[SW] 🗑️ Deleting old cache: ${cacheName}`);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log('[SW] 👍 Activation complete. Service Worker is ready.');
            return self.clients.claim(); // Immediately take control of pages
        })
    );
});

// -------------------------------------------------------------------------
// --- 3. FETCH (Handling network requests) ---
// -------------------------------------------------------------------------
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // CRITICAL: Bypass the cache for external APIs (PokeAPI, Gemini API) 
    // as their results are handled by LocalStorage cache in script.js.
    // Always go to the network for live data.
    if (url.pathname.includes('/api/v2/') || url.hostname.includes('generativelanguage.googleapis.com')) {
         // console.log(`[SW] 🌐 Network Only: Bypassing cache for API call to ${url.pathname}`);
         return; 
    }

    // Cache-First strategy for static assets: Try cache, then network
    event.respondWith(
        caches.match(event.request)
            .then((response) => {
                // Cache hit - return response
                if (response) {
                    console.log(`[SW] 💾 Cache HIT: ${url.pathname}`);
                    return response;
                }
                
                // Cache miss - fetch from network
                console.log(`[SW] 🌍 Cache MISS: Fetching ${url.pathname}`);
                return fetch(event.request);
            })
            .catch((error) => {
                console.error(`[SW] ⚠️ Fetch failed for ${url.pathname}:`, error);
                // Can optionally return a generic offline page here
            })
    );
});