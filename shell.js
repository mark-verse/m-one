// Home screen, navigation and updates. A new tool is one entry in TOOLS plus its folder.
import { openAdapter } from './core/db.js';
import { createStore } from './core/store.js';
import { backupAge } from './core/backup.js';
import { live } from './core/records.js';
import todo from './tools/todo/logic.js';
import expenses from './tools/expenses/logic.js';
import { byId } from './tools/list-tools.js';
import { byId as agent } from './tools/agent-tools.js';
import hacklab from './tools/hacklab/tool.js';
import diff from './tools/diff/logic.js';
import backtest from './tools/backtest/logic.js';
import position from './tools/position/logic.js';
import costs from './tools/costs/logic.js';
import { attempt, button, el, say } from './ui.js';

const COLOURS = ['gold', 'teal', 'rose', 'lilac'];
const listView = () => import('./tools/list-view.js');
const calcView = () => import('./tools/calc-view.js');
const own = (tool, view) => ({ tool, view });
// Home screen order: daily, trading, work, learning.
const TOOLS = [
  own(todo, () => import('./tools/todo/view.js')),
  own(expenses, () => import('./tools/expenses/view.js')),
  own(byId.notes, listView),
  own(byId.documents, listView),
  own(position, calcView),
  own(costs, calcView),
  own(byId.journal, listView),
  own(byId.hours, listView),
  own(byId.clients, listView),
  own(byId.quotes, listView),
  own(byId.study, listView),
  own(byId.flashcards, listView),
  own(byId.recipes, listView),
  own(agent.calledit, listView),
  own(agent.calm, listView),
  own(agent.ideakiller, listView),
  own(agent.paid, listView),
  own(agent.goingout, listView),
  own(agent.onetrip, listView),
  own(agent.versions, listView),
  own(hacklab, () => import('./tools/hacklab/view.js')),
  own(diff, calcView),
  own(backtest, calcView),
];
// Calculators save nothing, so they are left out of the store and the backup.
const SAVED = TOOLS.map((t) => t.tool).filter((tool) => tool.validate);
const ITCH_KEY = 'itchUrl';
const $ = (id) => document.getElementById(id);
let store;
let showing = 0;

const tile = (title, fact, colour, props) => el('a', { className: `tile ${colour}`, ...props },
  [el('b', { textContent: title }), el('span', { textContent: fact })]);

// The address of Itch List is typed once, so it is not written into the public code.
async function itchTile() {
  const url = await store.getMeta(ITCH_KEY);
  if (url) return tile('Itch List', 'Opens your app', 'rose', { href: url, rel: 'noopener' });
  return tile('Itch List', 'Tap to add its address', 'rose', {
    href: '#',
    onclick: (event) => {
      event.preventDefault();
      const typed = prompt('Paste the address of your Itch List app (starts with https://)')?.trim();
      if (!typed) return;
      if (!typed.startsWith('https://') || !URL.canParse(typed)) {
        say('That is not a https:// address.');
        return;
      }
      attempt(async () => {
        await store.setMeta(ITCH_KEY, typed);
        await show();
      });
    },
  });
}

async function home(screen) {
  let count = 0;
  const tiles = await Promise.all(TOOLS.map(async ({ tool }, i) => {
    const records = tool.validate ? await store.all(tool) : [];
    count += live(records).length;
    return tile(tool.title, tool.summary(records, new Date()), COLOURS[i % COLOURS.length], { href: `#${tool.id}` });
  }));
  tiles.push(await itchTile(), tile('Backup', 'Save or restore', 'lilac', { href: '#backup' }));
  const grid = el('div', { className: 'tiles' }, tiles);
  const search = el('input', { className: 'box', placeholder: 'Find a tool', ariaLabel: 'Find a tool' });
  search.oninput = () => {
    for (const node of grid.children) node.hidden = !node.querySelector('b').textContent.toLowerCase().includes(search.value.toLowerCase());
  };
  const warning = backupAge(await store.getMeta('lastBackup'), count, new Date());
  const notice = warning ? [el('p', { className: 'panel' }, [warning, ' ', el('a', { href: '#backup', textContent: 'Back up now' })])] : [];
  screen.append(search, ...notice, grid);
}

async function show() {
  const turn = ++showing;
  const id = location.hash.slice(1);
  const found = TOOLS.find((t) => t.tool.id === id);
  const screen = el('div');
  say('');
  await attempt(async () => {
    if (found) await (await found.view()).mount(screen, { store }, found.tool);
    else if (id === 'backup') await (await import('./data-view.js')).mount(screen, { store, tools: SAVED });
    else await home(screen);
  });
  if (turn !== showing) return; // a later tap already replaced this screen
  $('title').textContent = found?.tool.title ?? (id === 'backup' ? 'Backup' : 'M_One');
  $('back').hidden = !found && id !== 'backup';
  $('screen').replaceChildren(screen);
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
  await attempt(async () => {
    store = createStore(await openAdapter());
    window.addEventListener('hashchange', show);
    await show();
  });
  if ('serviceWorker' in navigator) await attempt(watchForUpdates);
}

start();
