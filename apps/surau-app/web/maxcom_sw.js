const BUILD = '__MAXCOM_BUILD__';
const FILES = __MAXCOM_FILES__;

const SHELL_CACHE = 'maxcom-shell-' + BUILD;
const NAVIGATION_TIMEOUT_MS = 4000;
// The box answers Vary: accept-encoding for the files it keeps compressed. One file has one stored copy here (the browser decodes it
// before it is stored), so a stored file is found whatever headers the asking request carries.
const MATCH_OPTIONS = { ignoreVary: true };

// Files that change with the surau (logo, short name) or with a release: always
// ask the network first, the cache is only the offline fallback.
function isNetworkFirstPath(path) {
  return (
    path === '/app/' ||
    path === '/app/index.html' ||
    path === '/app/manifest.json' ||
    // The page's own register file: a changed one must not wait behind the old cache, or the first build to carry a change
    // would run the previous register file once more.
    path === '/app/maxcom_register_sw.js' ||
    path === '/app/favicon.png' ||
    path.startsWith('/app/icons/')
  );
}

// The iOS help page and the profile are served by the box, never by the app
// shell: no cached index may stand in for them.
function isIosPath(path) {
  return path === '/app/ios' || path === '/app/ios.mobileconfig';
}

// No skipWaiting of its own: a new build waits, so a running session never swaps its files underneath itself. It takes over
// at the next launch, or when a page that has only just opened asks for it (see the message handler below).
// All or nothing for these core files: one that fails fails the install, nothing half-stored, the running build keeps its
// cache, and the next page load registers again, which retries. 'reload' because names are not content-hashed: a copy the
// browser kept from an earlier build must never be what a new build precaches.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Every other cache (older shells, Flutter's own flutter-app-cache and
      // friends) is dropped so the storage is reclaimed.
      .then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))))
    // clients.claim() is left out on purpose: the page that registered this
    // worker keeps working from the network until its next launch.
  );
});

// A page that opened a moment ago (maxcom_register_sw.js) asks the waiting build to take over, then reloads itself. Only when
// that page is the only open window of the app: a take-over replaces the files of every window, and another tab may be in a
// live. Otherwise the build keeps waiting for the next launch.
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'maxcom-skip-waiting') return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      if (windows.length <= 1) return self.skipWaiting();
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only same-origin GETs under /app/ are this worker's business.
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (!path.startsWith('/app/')) return;
  if (isIosPath(path)) return;

  if (request.mode === 'navigate' || isNetworkFirstPath(path)) {
    event.respondWith(networkFirstWithTimeout(event, request, SHELL_CACHE, NAVIGATION_TIMEOUT_MS));
  } else {
    event.respondWith(cacheFirst(event, request, SHELL_CACHE));
  }
});

function cacheable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

function store(event, cache, request, response) {
  if (!cacheable(response)) return;
  event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
}

async function networkFirstWithTimeout(event, request, cacheName, timeoutMs) {
  const cache = await caches.open(cacheName);

  let networkResolved = false;
  let networkError = null;
  const networkPromise = fetch(request)
    .then((response) => {
      networkResolved = true;
      store(event, cache, request, response);
      return response;
    })
    .catch((error) => {
      networkError = error;
      return null;
    });

  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => resolve(null), timeoutMs);
  });

  const networkResponse = await Promise.race([networkPromise, timeoutPromise]);
  // A server error on a navigation (the Box restarting behind a proxy) is not a shell: the cached one is better.
  const serverError = networkResponse && request.mode === 'navigate' && networkResponse.status >= 500;
  if (networkResponse && !serverError) {
    return networkResponse;
  }

  const fallbackRequest = request.mode === 'navigate' ? 'index.html' : request;
  const cachedResponse = await cache.match(fallbackRequest, MATCH_OPTIONS);
  if (cachedResponse) {
    return cachedResponse;
  }

  if (serverError) {
    return networkResponse;
  }

  if (!networkResolved) {
    return networkPromise;
  }

  throw networkError || new Error('Network request failed');
}

async function cacheFirst(event, request, cacheName) {
  const cache = await caches.open(cacheName);
  const cachedResponse = await cache.match(request, MATCH_OPTIONS);
  if (cachedResponse) {
    return cachedResponse;
  }

  const networkResponse = await fetch(request);
  store(event, cache, request, networkResponse);
  return networkResponse;
}
