// Everything is cached at install. A new version waits until the person taps "Update".
// Change CACHE whenever any file changes.
const CACHE = 'm-one-v5';
const SHELL = [
  './', 'index.html', 'style.css', 'shell.js', 'screens.js', 'registry.js', 'core/usage.js', 'core/today.js', 'data-view.js', 'ui.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'baloo-thambi-2.ttf',
  'core/records.js', 'core/fields.js', 'core/money.js', 'core/store.js', 'core/db.js', 'core/backup.js',
  'tools/todo/logic.js', 'tools/todo/view.js', 'tools/expenses/logic.js', 'tools/expenses/view.js',
  'tools/list-tools.js', 'tools/list-view.js', 'tools/extras.js', 'tools/calc-view.js',
  'tools/position/logic.js', 'tools/costs/logic.js', 'core/random.js', 'tools/agent-tools.js',
  'tools/diff/logic.js', 'tools/backtest/logic.js', 'tools/hacklab/logic.js', 'tools/hacklab/tool.js', 'tools/hacklab/view.js',
  'tools/options/logic.js', 'tools/gate/logic.js', 'tools/gate/tool.js', 'tools/gate/view.js',
  'tools/import/logic.js', 'tools/import/view.js', 'tools/review/logic.js', 'tools/greeks/logic.js', 'tools/ruin/logic.js',
  'tools/turnover/logic.js', 'tools/clock/logic.js', 'tools/clock/view.js', 'tools/moneyreview/logic.js', 'tools/week/logic.js',
  'tools/freelance/logic.js', 'tools/report-view.js',
  'tools/inbox/logic.js', 'tools/inbox/tool.js', 'tools/inbox/view.js',
];

self.addEventListener('install', (event) => {
  const fresh = SHELL.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)));
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Only this app's own old caches: other apps may share the address.
    const old = (await caches.keys()).filter((key) => key.startsWith('m-one-') && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
  })());
});
