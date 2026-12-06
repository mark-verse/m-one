// Navigation and updates. The menu bar at the bottom opens Today or one menu of tiles.
import { openAdapter } from './core/db.js';
import { createStore } from './core/store.js';
import { bump } from './core/usage.js';
import { newRecord } from './core/records.js';
import { SAVED, TOOLS } from './registry.js';
import inbox from './tools/inbox/tool.js';
import { fromShare } from './tools/inbox/logic.js';
import { category, loadAll, manage, MENU, more, today } from './screens.js';
import { attempt, el, say } from './ui.js';

const $ = (id) => document.getElementById(id);
const OTHER_SCREENS = ['backup', 'tiles'];
let store;
let showing = 0;

const isMenu = (id) => MENU.some((m) => m.id === id);
const menuOf = (id, found) => found?.category ?? (isMenu(id) ? id : OTHER_SCREENS.includes(id) ? 'more' : 'today');

function buildMenu() {
  $('menu').replaceChildren(...MENU.map((m) => el('a', { href: `#${m.id}`, id: `menu-${m.id}`, textContent: m.title })));
}

async function countOpen(id) {
  await store.setMeta('usage', bump(await store.getMeta('usage'), id, new Date()));
}

async function build(id, found, screen) {
  const hidden = (await store.getMeta('hidden')) ?? [];
  if (found) {
    await countOpen(id);
    await (await found.view()).mount(screen, { store }, found.tool);
    return;
  }
  if (id === 'backup') {
    await (await import('./data-view.js')).mount(screen, { store, tools: SAVED });
    return;
  }
  const data = await loadAll(store);
  let parts;
  if (id === 'tiles') parts = await manage(store, hidden, show);
  else if (id === 'more') parts = await more(store, data, hidden, show);
  else if (isMenu(id) && id !== 'today') parts = category(id, data, hidden);
  else parts = await today(store, data, hidden);
  screen.append(...parts);
}

const heading = (id, found) => found?.tool.title ?? { backup: 'Backup', tiles: 'Tiles', today: 'M_One' }[id] ?? MENU.find((m) => m.id === id)?.title ?? 'M_One';

async function show() {
  const turn = ++showing;
  const id = location.hash.slice(1) || 'today';
  const found = TOOLS.find((t) => t.tool.id === id);
  const screen = el('div');
  say('');
  await attempt(() => build(id, found, screen));
  if (turn !== showing) return; // a later tap already replaced this screen
  const group = menuOf(id, found);
  for (const link of $('menu').children) link.toggleAttribute('aria-current', link.id === `menu-${group}`);
  $('title').textContent = heading(id, found);
  $('back').hidden = !found && !OTHER_SCREENS.includes(id);
  $('back').href = `#${group === 'today' ? '' : group}`;
  $('screen').replaceChildren(screen);
}

// Text shared from another app arrives as address parameters and goes to the inbox, never straight into a tool.
async function takeShared() {
  const text = fromShare(new URLSearchParams(location.search));
  if (location.search) history.replaceState(null, '', location.pathname);
  if (!text) return;
  await store.save(inbox, newRecord({ text }, new Date(), crypto.randomUUID()));
  location.hash = '#inbox';
}

async function watchForUpdates() {
  const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const offer = () => {
    if (!registration.waiting || !navigator.serviceWorker.controller) return;
    $('update').hidden = false;
    $('update-now').onclick = () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
      registration.waiting.postMessage('update');
    };
  };
  registration.addEventListener('updatefound', () => registration.installing.addEventListener('statechange', offer));
  offer();
}

async function start() {
  buildMenu();
  await attempt(async () => {
    store = createStore(await openAdapter());
    window.addEventListener('hashchange', show);
    await takeShared();
    await show();
  });
  if ('serviceWorker' in navigator) await attempt(watchForUpdates);
}

start();
