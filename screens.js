// The screens made of tiles: Today, each menu, More, and the tile manager.
import { backupAge } from './core/backup.js';
import { dueToday } from './core/today.js';
import { idle } from './core/usage.js';
import { live } from './core/records.js';
import { CATEGORIES, SAVED, TOOLS } from './registry.js';
import { attempt, button, el } from './ui.js';

const COLOURS = ['gold', 'teal', 'rose', 'lilac'];
const ITCH_KEY = 'itchUrl';

export const tile = (title, fact, colour, props) => el('a', { className: `tile ${colour}`, ...props },
  [el('b', { textContent: title }), el('span', { textContent: fact })]);

export async function loadAll(store) {
  const entries = await Promise.all(SAVED.map(async (tool) => [tool.id, await store.all(tool)]));
  return Object.fromEntries(entries);
}

const tilesFor = (items, data, hidden) => items.filter(({ tool }) => !hidden.includes(tool.id))
  .map(({ tool }, i) => tile(tool.title, tool.summary(data[tool.id] ?? [], new Date()), COLOURS[i % COLOURS.length], { href: `#${tool.id}` }));

export function category(id, data, hidden) {
  const grid = el('div', { className: 'tiles' }, tilesFor(TOOLS.filter((t) => t.category === id), data, hidden));
  return [grid.children.length ? grid : el('p', { className: 'empty', textContent: 'Every tile here is hidden. Unhide them under More, Tiles.' })];
}

function searchBox(data, hidden) {
  const results = el('div', { className: 'tiles' });
  const box = el('input', { className: 'box', placeholder: 'Find a tool', ariaLabel: 'Find a tool' });
  box.oninput = () => {
    const wanted = box.value.trim().toLowerCase();
    const found = wanted ? TOOLS.filter(({ tool }) => tool.title.toLowerCase().includes(wanted)) : [];
    results.replaceChildren(...tilesFor(found, data, hidden));
  };
  return [box, results];
}

export async function today(store, data, hidden) {
  const lines = dueToday(TOOLS, data, new Date());
  const count = Object.values(data).reduce((sum, list) => sum + live(list).length, 0);
  const warning = backupAge(await store.getMeta('lastBackup'), count, new Date());
  const waiting = live(data.inbox ?? []).length;
  const notices = [warning && el('p', { className: 'panel' }, [warning, ' ', el('a', { href: '#backup', textContent: 'Back up now' })]),
    waiting && el('p', { className: 'panel' }, [`${waiting} shared ${waiting === 1 ? 'item' : 'items'} waiting. `, el('a', { href: '#inbox', textContent: 'Sort them' })])].filter(Boolean);
  const due = lines.length
    ? el('ul', {}, lines.map((l) => el('li', {}, [el('a', { href: `#${l.tool}`, textContent: l.text })])))
    : el('p', { className: 'empty', textContent: 'Nothing is due today.' });
  const quick = el('div', { className: 'row' }, ['todo', 'expenses', 'notes'].map((id) => {
    const tool = TOOLS.find((t) => t.tool.id === id).tool;
    return el('a', { className: 'chip', href: `#${id}`, textContent: `+ ${tool.title}` });
  }));
  return [...searchBox(data, hidden), quick, ...notices, el('h2', { textContent: 'Due today' }), due];
}

async function itchTile(store, redraw) {
  const url = await store.getMeta(ITCH_KEY);
  if (url) return tile('Itch List', 'Opens your app', 'rose', { href: url, rel: 'noopener' });
  return tile('Itch List', 'Tap to add its address', 'rose', {
    href: '#',
    onclick: (event) => {
      event.preventDefault();
      const typed = prompt('Paste the address of your Itch List app (starts with https://)')?.trim();
      if (!typed) return;
      if (!typed.startsWith('https://') || !URL.canParse(typed)) return;
      attempt(async () => {
        await store.setMeta(ITCH_KEY, typed);
        await redraw();
      });
    },
  });
}

export async function more(store, data, hidden, redraw) {
  const inbox = TOOLS.find((t) => t.tool.id === 'inbox').tool;
  const tiles = [tile(inbox.title, inbox.summary(data.inbox ?? [], new Date()), 'gold', { href: '#inbox' }),
    await itchTile(store, redraw), tile('Backup', 'Save or restore', 'lilac', { href: '#backup' }),
    tile('Tiles', `${hidden.length} hidden`, 'teal', { href: '#tiles' })];
  return [el('div', { className: 'tiles' }, tiles)];
}

// Shows how often each tile is opened, offers to hide the quiet ones, and brings hidden ones back.
export async function manage(store, hidden, redraw) {
  const usage = await store.getMeta('usage');
  const ids = TOOLS.map((t) => t.tool.id).filter((id) => id !== 'inbox');
  const quiet = idle(usage, ids.filter((id) => !hidden.includes(id)), new Date());
  const title = (id) => TOOLS.find((t) => t.tool.id === id).tool.title;
  const set = (next) => attempt(async () => {
    await store.setMeta('hidden', next);
    await redraw();
  });
  const row = (id, label, actions) => el('li', {}, [el('span', {}, [el('b', { textContent: title(id) }), el('small', { textContent: label })]), ...actions]);
  const opened = (id) => {
    const seen = usage?.opens[id];
    return seen ? `opened ${seen.count} times, last ${seen.last.slice(0, 10)}` : 'never opened';
  };
  const sections = [];
  sections.push(el('p', { className: 'panel', textContent: usage ? `Counting since ${usage.since.slice(0, 10)}. Counts stay on this phone.` : 'Counting starts when you open a tile.' }));
  if (quiet.length) {
    sections.push(el('h2', { textContent: 'Not opened in 30 days' }),
      el('ul', {}, quiet.map((id) => row(id, opened(id), [button('Hide', () => set([...hidden, id]))]))),
      button(`Hide all ${quiet.length}`, () => set([...hidden, ...quiet]), 'go'));
  }
  if (hidden.length) {
    sections.push(el('h2', { textContent: 'Hidden' }),
      el('ul', {}, hidden.map((id) => row(id, 'Your data is kept', [button('Unhide', () => set(hidden.filter((h) => h !== id)))]))));
  }
  sections.push(el('h2', { textContent: 'All tiles' }), el('ul', {}, ids.filter((id) => !hidden.includes(id)).map((id) => row(id, opened(id), []))));
  return sections;
}

export const MENU = [{ id: 'today', title: 'Today' }, ...CATEGORIES];
