import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const swPath = join(__dirname, '..', '..', 'apps', 'surau-app', 'web', 'maxcom_sw.js');
const swSource = readFileSync(swPath, 'utf8');

function makeResponse(url, options = {}) {
  return {
    url,
    ok: options.ok !== undefined ? options.ok : (options.status || 200) < 300,
    status: options.status || 200,
    type: options.type || 'basic',
    _source: options.source || 'network',
    clone() {
      return makeResponse(url, { ...options });
    },
  };
}

const calls = { skipWaiting: 0, claim: 0 };

function makeSelf(origin = 'https://box.example.com') {
  const listeners = {};
  const state = { windows: [{}] };
  return {
    location: { origin },
    addEventListener(type, handler) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(handler);
    },
    skipWaiting: () => {
      calls.skipWaiting++;
      return Promise.resolve();
    },
    clients: {
      claim: async () => {
        calls.claim++;
      },
      // the open windows of the scope; a test sets the list
      matchAll: async () => state.windows,
    },
    _state: state,
    _listeners: listeners,
  };
}

function makeCaches(self, fetch) {
  const store = new Map();
  return {
    _store: store,
    async open(name) {
      if (!store.has(name)) store.set(name, new Map());
      const cache = store.get(name);
      return {
        async match(request, options = {}) {
          const key = normalizeKey(request, self);
          cache.matchOptions = options;
          return cache.get(key) || null;
        },
        async put(request, response) {
          const key = normalizeKey(request, self);
          response._cached = true;
          cache.set(key, response);
        },
        // As in a browser: all or nothing, and a response that is not ok fails the whole call.
        async addAll(requests) {
          const staged = [];
          for (const item of requests) {
            const request = typeof item === 'string' ? new Request(item) : item;
            const fullUrl = request.url.startsWith('http') ? request.url : self.location.origin + '/app/' + request.url;
            const response = await fetch(Object.assign(new Request(fullUrl), { cache: request.cache }));
            if (!response.ok) throw new TypeError('addAll: bad response status ' + response.status + ' for ' + fullUrl);
            response._cached = true;
            staged.push([fullUrl, response]);
          }
          for (const [key, response] of staged) cache.set(key, response);
        },
      };
    },
    async keys() {
      return Array.from(store.keys());
    },
    async delete(name) {
      return store.delete(name);
    },
  };
}

function normalizeKey(request, self) {
  if (typeof request === 'string') {
    if (request.startsWith('/')) return self.location.origin + request;
    return self.location.origin + '/app/' + request;
  }
  return request.url;
}

function makeEvent() {
  const waits = [];
  return {
    waitUntil(p) {
      waits.push(p);
      return p;
    },
    _waits: waits,
  };
}

function makeFetchEvent(request, options = {}) {
  const calls = [];
  return {
    request,
    waitUntil() {},
    respondWith(response) {
      calls.push(response);
      if (options.respondWith) options.respondWith(response);
    },
    _respondWithCalls: calls,
  };
}

function makeRequest(url, options = {}) {
  return {
    url,
    method: options.method || 'GET',
    mode: options.mode || 'no-cors',
  };
}

class Request {
  constructor(url, init = {}) {
    this.url = url;
    this.cache = init.cache || 'default';
  }
}

async function loadSw(build = 'test', files = ['index.html', 'manifest.json'], options = {}) {
  const self = makeSelf(options.origin);
  const fetchLog = [];
  const fetchImpl = {
    fn:
      options.fetchImpl ||
      (async (request) => makeResponse(typeof request === 'string' ? request : request.url)),
  };
  const fetch = async (request) => {
    fetchLog.push(typeof request === 'string' ? request : request.url);
    return fetchImpl.fn(request);
  };
  const caches = makeCaches(self, fetch);
  const clients = self.clients;

  const source = swSource
    .replace("__MAXCOM_BUILD__", build)
    .replace("__MAXCOM_FILES__", JSON.stringify(files));

  const fn = new Function('self', 'caches', 'fetch', 'clients', 'Request', source);
  fn(self, caches, fetch, clients, Request);

  return { self, caches, fetchLog, fetch, fetchImpl, clients };
}

async function dispatchInstall(env) {
  const event = makeEvent();
  for (const handler of env.self._listeners.install || []) {
    handler(event);
  }
  await Promise.all(event._waits);
}

async function dispatchActivate(env) {
  const event = makeEvent();
  for (const handler of env.self._listeners.activate || []) {
    handler(event);
  }
  await Promise.all(event._waits);
}

async function dispatchFetch(env, request, options = {}) {
  const event = makeFetchEvent(request, options);
  for (const handler of env.self._listeners.fetch || []) {
    handler(event);
  }
  if (event._respondWithCalls.length > 0) {
    return event._respondWithCalls[0];
  }
  return undefined;
}

test('precaches files on install', async () => {
  const env = await loadSw('v1', ['index.html', 'manifest.json']);
  await dispatchInstall(env);
  const cache = env.caches._store.get('maxcom-shell-v1');
  assert.ok(cache);
  assert.ok(cache.has('https://box.example.com/app/index.html'));
  assert.ok(cache.has('https://box.example.com/app/manifest.json'));
});

test('does not intercept /api/ requests', async () => {
  const env = await loadSw();
  await dispatchInstall(env);
  const req = makeRequest('https://box.example.com/api/foo');
  const responded = await dispatchFetch(env, req);
  assert.strictEqual(responded, undefined);
});

test('does not intercept other origins', async () => {
  const env = await loadSw();
  await dispatchInstall(env);
  const req = makeRequest('https://other.example.com/app/foo.js');
  const responded = await dispatchFetch(env, req);
  assert.strictEqual(responded, undefined);
});

test('does not intercept non-GET requests', async () => {
  const env = await loadSw();
  await dispatchInstall(env);
  const req = makeRequest('https://box.example.com/app/foo.js', { method: 'POST' });
  const responded = await dispatchFetch(env, req);
  assert.strictEqual(responded, undefined);
});

test('does not intercept /assets/, /surau-logo, or /islamic/', async () => {
  const env = await loadSw();
  await dispatchInstall(env);
  for (const path of ['/assets/logo.png', '/surau-logo', '/islamic/foo.png']) {
    const req = makeRequest('https://box.example.com' + path);
    const responded = await dispatchFetch(env, req);
    assert.strictEqual(responded, undefined, path);
  }
});

test('navigation falls back to cache when the network fails', async () => {
  const env = await loadSw('v1', ['index.html', 'manifest.json']);
  await dispatchInstall(env);
  env.fetchImpl.fn = async () => {
    throw new Error('network offline');
  };

  const req = makeRequest('https://box.example.com/app/', { mode: 'navigate' });
  const responded = await dispatchFetch(env, req);
  assert.ok(responded, 'should return cached response');
  assert.strictEqual(responded._source, 'network');
  assert.ok(responded._cached, 'response came from cache');
  assert.strictEqual(responded.url, 'https://box.example.com/app/index.html');
});

test('navigation answered with a 5xx falls back to the cached shell, and shows the 5xx when nothing is cached', async () => {
  const env = await loadSw('v1', ['index.html', 'manifest.json']);
  await dispatchInstall(env);
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { status: 502 });
  const req = makeRequest('https://box.example.com/app/', { mode: 'navigate' });
  const responded = await dispatchFetch(env, req);
  assert.ok(responded._cached, 'the cached shell, not the 502');
  assert.strictEqual(responded.url, 'https://box.example.com/app/index.html');
  const other = makeRequest('https://box.example.com/app/never-cached.html', { mode: 'navigate' });
  const bare = await loadSw('v1', []);
  bare.fetchImpl.fn = async (request) => makeResponse(request.url, { status: 502 });
  const r2 = await dispatchFetch(bare, other);
  assert.strictEqual(r2.status, 502);
});

test('old caches are removed on activate', async () => {
  const env = await loadSw('v2', ['index.html']);
  await env.caches.open('maxcom-shell-v1');
  assert.ok(env.caches._store.has('maxcom-shell-v1'));
  await dispatchInstall(env);
  await dispatchActivate(env);
  assert.ok(!env.caches._store.has('maxcom-shell-v1'));
  assert.ok(env.caches._store.has('maxcom-shell-v2'));
});

test('cache-first serves shell files from cache', async () => {
  const env = await loadSw('v1', ['index.html', 'main.dart.js']);
  await dispatchInstall(env);
  const req = makeRequest('https://box.example.com/app/main.dart.js');
  const responded = await dispatchFetch(env, req);
  assert.ok(responded);
  assert.ok(responded._cached);
  assert.strictEqual(responded.url, 'https://box.example.com/app/main.dart.js');
});

test('install does not skipWaiting and activate does not claim', async () => {
  calls.skipWaiting = 0;
  calls.claim = 0;
  const env = await loadSw('v1', ['index.html']);
  await dispatchInstall(env);
  await dispatchActivate(env);
  assert.strictEqual(calls.skipWaiting, 0);
  assert.strictEqual(calls.claim, 0);
});

test('activate deletes every other cache, Flutter caches included', async () => {
  const env = await loadSw('v2', ['index.html']);
  await env.caches.open('flutter-app-cache');
  await env.caches.open('flutter-temp-cache');
  await env.caches.open('maxcom-shell-v1');
  await dispatchInstall(env);
  await dispatchActivate(env);
  assert.deepStrictEqual(Array.from(env.caches._store.keys()), ['maxcom-shell-v2']);
});

test('index, manifest, favicon and icons are network-first', async () => {
  const env = await loadSw('v1', ['index.html', 'manifest.json', 'favicon.png', 'icons/Icon-192.png']);
  await dispatchInstall(env);
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { source: 'fresh' });
  for (const path of ['/app/index.html', '/app/manifest.json', '/app/favicon.png', '/app/icons/Icon-192.png']) {
    const responded = await dispatchFetch(env, makeRequest('https://box.example.com' + path));
    assert.strictEqual(responded._source, 'fresh', path);
  }
});

test('/app/ios and /app/ios.mobileconfig are never intercepted', async () => {
  const env = await loadSw('v1', ['index.html']);
  await dispatchInstall(env);
  for (const path of ['/app/ios', '/app/ios.mobileconfig']) {
    const responded = await dispatchFetch(env, makeRequest('https://box.example.com' + path, { mode: 'navigate' }));
    assert.strictEqual(responded, undefined, path);
  }
});

test('only 200 basic responses are cached', async () => {
  const env = await loadSw('v1', ['index.html']);
  await dispatchInstall(env);
  const cache = env.caches._store.get('maxcom-shell-v1');
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { status: 206 });
  await dispatchFetch(env, makeRequest('https://box.example.com/app/a.js'));
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { type: 'opaque' });
  await dispatchFetch(env, makeRequest('https://box.example.com/app/b.js'));
  env.fetchImpl.fn = async (request) => makeResponse(request.url);
  await dispatchFetch(env, makeRequest('https://box.example.com/app/c.js'));
  assert.ok(!cache.has('https://box.example.com/app/a.js'));
  assert.ok(!cache.has('https://box.example.com/app/b.js'));
  assert.ok(cache.has('https://box.example.com/app/c.js'));
});

test('install asks the network, never a copy the browser kept from an earlier build', async () => {
  const env = await loadSw('v2', ['index.html', 'main.dart.js']);
  const seen = [];
  env.fetchImpl.fn = async (request) => {
    seen.push([request.url, request.cache]);
    return makeResponse(request.url);
  };
  await dispatchInstall(env);
  assert.deepStrictEqual(seen.map(([, cache]) => cache), ['reload', 'reload']);
  assert.strictEqual(seen.length, 2);
});

test('one failed core file fails the whole install, and the cache of the running build is left as it is', async () => {
  const env = await loadSw('v1', ['index.html', 'main.dart.js']);
  await dispatchInstall(env);
  const old = env.caches._store.get('maxcom-shell-v1');
  const before = [...old.keys()].sort();

  const next = await loadSw('v2', ['index.html', 'main.dart.js']);
  next.caches._store.set('maxcom-shell-v1', old);
  next.fetchImpl.fn = async (request) => makeResponse(request.url, { status: request.url.endsWith('main.dart.js') ? 503 : 200 });
  await assert.rejects(dispatchInstall(next), /bad response status 503/);
  assert.deepStrictEqual([...next.caches._store.get('maxcom-shell-v2').keys()], [], 'nothing half-stored');
  assert.deepStrictEqual([...old.keys()].sort(), before);
  // activate never ran for the failed worker, so the running build keeps its cache
  assert.ok(next.caches._store.has('maxcom-shell-v1'));
});

test('a new index.html with the old cached main.dart.js still starts: the old files come from the old cache, not the network', async () => {
  const env = await loadSw('old', ['index.html', 'flutter_bootstrap.js', 'main.dart.js', 'canvaskit/canvaskit.wasm']);
  await dispatchInstall(env);
  await dispatchActivate(env);
  // the Box was updated: the network now answers a different index.html
  env.fetchLog.length = 0;
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { source: 'new box' });
  const page = await dispatchFetch(env, makeRequest('https://box.example.com/app/', { mode: 'navigate' }));
  assert.strictEqual(page._source, 'new box');
  const seen = [];
  for (const path of ['flutter_bootstrap.js', 'main.dart.js', 'canvaskit/canvaskit.wasm']) {
    const r = await dispatchFetch(env, makeRequest('https://box.example.com/app/' + path));
    seen.push([path, r._cached === true && r._source === 'network']);
  }
  assert.deepStrictEqual(seen.map(([, ok]) => ok), [true, true, true], 'the three files come from the old cache');
  assert.deepStrictEqual(env.fetchLog, ['https://box.example.com/app/'], 'only the page went to the network');
  // the new build waits (no skipWaiting, no claim) and takes over at the next launch
  assert.strictEqual(calls.skipWaiting, 0);
});

test('a Box restored to an older version: the older worker replaces the newer cache', async () => {
  const env = await loadSw('2026.12.5', ['index.html']);
  await dispatchInstall(env);
  await dispatchActivate(env);
  const older = await loadSw('2026.11.1', ['index.html']);
  older.caches._store.set('maxcom-shell-2026.12.5', env.caches._store.get('maxcom-shell-2026.12.5'));
  await dispatchInstall(older);
  await dispatchActivate(older);
  assert.deepStrictEqual([...older.caches._store.keys()], ['maxcom-shell-2026.11.1']);
});

test('the kiosk page at / and the API of the cloud are left alone by the worker', async () => {
  const env = await loadSw('v1', ['index.html'], { origin: 'https://cloud.example.com' });
  await dispatchInstall(env);
  for (const path of ['/', '/api/health', '/api/auth/unlock', '/surau-logo', '/application']) {
    assert.strictEqual(await dispatchFetch(env, makeRequest('https://cloud.example.com' + path, { mode: path === '/' ? 'navigate' : 'cors' })), undefined, path);
  }
});

test('a cached file is found whatever Vary the box sent (the compressed copies make it send Vary: accept-encoding)', async () => {
  const env = await loadSw('v1', ['index.html', 'main.dart.js']);
  await dispatchInstall(env);
  await dispatchFetch(env, makeRequest('https://box.example.com/app/main.dart.js'));
  assert.strictEqual(env.caches._store.get('maxcom-shell-v1').matchOptions.ignoreVary, true);
  env.fetchImpl.fn = async () => {
    throw new Error('network offline');
  };
  await dispatchFetch(env, makeRequest('https://box.example.com/app/', { mode: 'navigate' }));
  assert.strictEqual(env.caches._store.get('maxcom-shell-v1').matchOptions.ignoreVary, true);
});

// ---- take-over of a waiting build: no skipWaiting of its own, only on the page's word, only when that page is the only window ----
async function dispatchMessage(env, data) {
  const event = makeEvent();
  event.data = data;
  for (const handler of env.self._listeners.message || []) handler(event);
  await Promise.all(event._waits);
}

test('a skip-waiting message from the only open window makes the waiting build take over', async () => {
  calls.skipWaiting = 0;
  const env = await loadSw('v2', ['index.html']);
  env.self._state.windows = [{}];
  await dispatchMessage(env, { type: 'maxcom-skip-waiting' });
  assert.strictEqual(calls.skipWaiting, 1);
  assert.strictEqual(calls.claim, 0, 'still no claim');
});

test('with a second window open the waiting build keeps waiting, so no other tab swaps its files underneath itself', async () => {
  calls.skipWaiting = 0;
  const env = await loadSw('v2', ['index.html']);
  env.self._state.windows = [{}, {}];
  await dispatchMessage(env, { type: 'maxcom-skip-waiting' });
  assert.strictEqual(calls.skipWaiting, 0);
});

test('any other message is ignored', async () => {
  calls.skipWaiting = 0;
  const env = await loadSw('v2', ['index.html']);
  for (const data of [undefined, null, 'maxcom-skip-waiting', {}, { type: 'other' }]) await dispatchMessage(env, data);
  assert.strictEqual(calls.skipWaiting, 0);
});

test('the register file is network-first, so a changed one is not held back by the old cache', async () => {
  const env = await loadSw('v1', ['index.html', 'maxcom_register_sw.js']);
  await dispatchInstall(env);
  env.fetchImpl.fn = async (request) => makeResponse(request.url, { source: 'fresh' });
  const responded = await dispatchFetch(env, makeRequest('https://box.example.com/app/maxcom_register_sw.js'));
  assert.strictEqual(responded._source, 'fresh');
});

// ---- the page side: maxcom_register_sw.js run against a fake browser ----
const registerSource = readFileSync(join(__dirname, '..', '..', 'apps', 'surau-app', 'web', 'maxcom_register_sw.js'), 'utf8');

function makeBrowser({ controller = {}, waiting = null, installing = null, flag = null, registerFails = false } = {}) {
  const log = { posted: [], reloads: 0, registered: [], stored: {} };
  if (flag) log.stored['maxcom-sw-reloaded'] = flag;
  const listeners = {};
  const regListeners = {};
  const reg = {
    waiting,
    installing,
    addEventListener(type, fn) { (regListeners[type] ||= []).push(fn); },
  };
  const container = {
    controller,
    register(url, options) {
      log.registered.push([url, options]);
      return registerFails ? Promise.reject(new Error('refused')) : Promise.resolve(reg);
    },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
  };
  let now = 1000;
  const windowListeners = {};
  const context = {
    window: { addEventListener(type, fn) { (windowListeners[type] ||= []).push(fn); } },
    navigator: { serviceWorker: container, storage: { persist: () => Promise.resolve(true) } },
    sessionStorage: {
      getItem: (k) => (k in log.stored ? log.stored[k] : null),
      setItem: (k, v) => { log.stored[k] = String(v); },
      removeItem: (k) => { delete log.stored[k]; },
    },
    location: { reload() { log.reloads++; } },
    Date: { now: () => now },
  };
  runInNewContext(registerSource, context);
  return {
    log, reg, container,
    advance: (ms) => { now += ms; },
    async load() {
      for (const fn of windowListeners.load || []) fn();
      await new Promise((resolve) => setImmediate(resolve));
    },
    fire(target, type) { for (const fn of (target === 'reg' ? regListeners : listeners)[type] || []) fn(); },
    touch(type = 'pointerdown') { for (const fn of windowListeners[type] || []) fn(); },
  };
}

function makeWorker() {
  const w = { state: 'installed', posted: [], listeners: {} };
  w.postMessage = (m) => w.posted.push(m);
  w.addEventListener = (type, fn) => { (w.listeners[type] ||= []).push(fn); };
  return w;
}

test('page: a waiting build is told to take over and the page reloads once when it has', async () => {
  const waiting = makeWorker();
  const b = makeBrowser({ waiting });
  await b.load();
  assert.strictEqual(JSON.stringify(waiting.posted), JSON.stringify([{ type: 'maxcom-skip-waiting' }]));
  assert.strictEqual(b.log.reloads, 0, 'not before the new build is in charge');
  b.fire('container', 'controllerchange');
  b.fire('container', 'controllerchange');
  assert.strictEqual(b.log.reloads, 1);
});

test('page: a touch between the take-over request and the controllerchange cancels the reload', async () => {
  const waiting = makeWorker();
  const b = makeBrowser({ waiting });
  await b.load();
  b.touch('pointerdown');
  b.fire('container', 'controllerchange');
  assert.strictEqual(b.log.reloads, 0);
});

test('page: once the person has touched or typed, a waiting build is left for the next launch (never a reload under a tap on Berhenti)', async () => {
  for (const type of ['pointerdown', 'keydown']) {
    const installing = makeWorker();
    installing.state = 'installing';
    const b = makeBrowser({ installing });
    await b.load();
    b.touch(type);
    installing.state = 'installed';
    for (const fn of installing.listeners.statechange || []) fn();
    assert.deepStrictEqual(installing.posted, [], type);
    assert.strictEqual(b.log.reloads, 0, type);
  }
});

test('page: a build that finishes installing soon after the page opened takes over the same way', async () => {
  const installing = makeWorker();
  installing.state = 'installing';
  const b = makeBrowser({ installing });
  await b.load();
  assert.deepStrictEqual(installing.posted, []);
  b.advance(5000);
  installing.state = 'installed';
  b.reg.waiting = installing;
  b.reg.installing = null;
  for (const fn of installing.listeners.statechange || []) fn();
  assert.strictEqual(JSON.stringify(installing.posted), JSON.stringify([{ type: 'maxcom-skip-waiting' }]));
});

test('page: a build found after the page has been in use for a while is left for the next launch', async () => {
  const installing = makeWorker();
  installing.state = 'installing';
  const b = makeBrowser({ installing });
  await b.load();
  b.advance(10 * 60 * 1000);
  installing.state = 'installed';
  b.reg.waiting = installing;
  for (const fn of installing.listeners.statechange || []) fn();
  assert.deepStrictEqual(installing.posted, []);
  b.fire('container', 'controllerchange');
  assert.strictEqual(b.log.reloads, 0, 'a take-over nobody asked for never reloads a page in use');
});

test('page: the first install (no worker in charge yet) neither asks nor reloads', async () => {
  const waiting = makeWorker();
  const b = makeBrowser({ controller: null, waiting });
  await b.load();
  assert.deepStrictEqual(waiting.posted, []);
  b.fire('container', 'controllerchange');
  assert.strictEqual(b.log.reloads, 0);
});

test('page: one automatic reload per waiting build, never a loop', async () => {
  const waiting = makeWorker();
  const b = makeBrowser({ waiting, flag: '1' });
  await b.load();
  assert.deepStrictEqual(waiting.posted, [], 'already reloaded once for it');
  assert.strictEqual(b.log.stored['maxcom-sw-reloaded'], '1', 'the mark stays while a build still waits');
});

test('page: the mark is cleared once nothing waits, so the next update is taken again', async () => {
  const b = makeBrowser({ waiting: null, flag: '1' });
  await b.load();
  assert.ok(!('maxcom-sw-reloaded' in b.log.stored));
});

test('page: a refused registration is silent', async () => {
  const b = makeBrowser({ registerFails: true });
  await b.load();
  assert.strictEqual(JSON.stringify(b.log.registered), JSON.stringify([['maxcom_sw.js', { scope: '/app/' }]]));
  assert.strictEqual(b.log.reloads, 0);
});
