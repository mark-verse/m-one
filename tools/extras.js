// The few things some list tools do beyond adding and listing.
import { calendarFile, dueCards, review } from './list-tools.js';
import { dayOf, newRecord } from '../core/records.js';
import gate from './gate/tool.js';
import { status } from './gate/logic.js';
import { attempt, button, el, field, say } from '../ui.js';

const TIMER_KEY = 'studyTimer';
const MINUTE_MS = 60000;
const MAX_MINUTES = 1440;

function download(name, content, type) {
  const link = el('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  link.click();
  URL.revokeObjectURL(link.href);
}

async function share(text) {
  if (navigator.share) {
    await navigator.share({ text });
    return;
  }
  await navigator.clipboard.writeText(text);
  say('Copied.');
}

function rowActions(tool, record) {
  if (tool.id === 'documents') {
    return [button('Add to calendar', () => download('expiry.ics', calendarFile(record), 'text/calendar'))];
  }
  if (tool.shareText) return [button('Share', () => attempt(() => share(tool.shareText(record))))];
  return [];
}

// The start time is stored, so closing the app does not lose a running timer.
async function timer(top, tool, { store, save }) {
  const subject = field('What are you studying?', { maxLength: 200 });
  const toggle = button('', () => attempt(press), 'go');
  const show = async () => {
    const running = await store.getMeta(TIMER_KEY);
    toggle.textContent = running ? 'Stop and save' : 'Start timer';
    if (running) subject.value = running.subject;
  };
  async function press() {
    const running = await store.getMeta(TIMER_KEY);
    if (!running) {
      if (!subject.value.trim()) throw new Error('Write what you are studying first.');
      await store.setMeta(TIMER_KEY, { subject: subject.value.trim(), start: Date.now() });
      say('Timer running.');
    } else {
      const minutes = Math.min(Math.max(Math.round((Date.now() - running.start) / MINUTE_MS), 1), MAX_MINUTES);
      const values = { date: dayOf(new Date()), subject: running.subject, minutes: String(minutes) };
      await save(newRecord(tool.input(values, new Date()), new Date(), crypto.randomUUID()));
      await store.setMeta(TIMER_KEY, null);
      subject.value = '';
      say(`Saved ${minutes} min.`);
    }
    await show();
  }
  top.append(el('div', { className: 'form panel' }, [subject, toggle]));
  await show();
}

async function cards(top, tool, { store, save }) {
  const box = el('div', { className: 'panel form' });
  const next = async () => {
    const [card] = dueCards(await store.all(tool), new Date());
    if (!card) {
      box.replaceChildren(el('b', { textContent: 'No cards to review now.' }), button('Check again', () => attempt(next)));
      return;
    }
    const answer = el('p', { className: 'pre', textContent: card.back, hidden: true });
    const grade = (knew) => attempt(async () => {
      await save(review(card, knew, new Date()));
      await next();
    });
    const graded = el('div', { className: 'row', hidden: true }, [button('Got it', () => grade(true), 'go'), button('Again', () => grade(false))]);
    const reveal = button('Show answer', () => {
      answer.hidden = false;
      graded.hidden = false;
      reveal.hidden = true;
    });
    box.replaceChildren(el('b', { className: 'pre', textContent: card.front }), reveal, answer, graded);
  };
  top.append(box);
  await next();
}

async function gateNote(top, tool, { store }) {
  const s = status(await store.all(gate), new Date());
  if (s.locked) top.append(el('p', { className: 'panel', textContent: `Pre-trade gate is locked: ${s.reason}. Do not add a trade today.` }));
}

const TOPS = { study: timer, flashcards: cards, journal: gateNote };

export const extras = {
  rowActions,
  top: async (node, tool, context) => TOPS[tool.id]?.(node, tool, context),
};
