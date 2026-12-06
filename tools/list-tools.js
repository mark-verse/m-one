// The tools that are "a list of things with a few fields". Each is data plus its own sums.
import { date, long, makeTool, money, number, select, text } from '../core/fields.js';
import { formatRupees } from '../core/money.js';
import { dayOf, isDay, live } from '../core/records.js';

const DAY_MS = 86400000;
const SOON_DAYS = 30;
const GAPS = [1, 2, 4, 8, 16, 32];

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const total = (list, value) => list.reduce((sum, r) => sum + value(r), 0);
const addDays = (now, days) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
const thisMonth = (records, now) => live(records).filter((r) => r.date.startsWith(dayOf(now).slice(0, 7)));
const newestFirst = (a, b) => (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt);
const join = (...parts) => parts.filter(Boolean).join(', ');
const rupees = (paise) => `${paise < 0 ? '-' : ''}${formatRupees(Math.abs(paise))}`;

export const gross = (t) => Math.round((t.exit - t.entry) * t.qty) * (t.side === 'sell' ? -1 : 1);
export const pnl = (t) => gross(t) - t.charges;

const escapeIcs = (value) => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

// A calendar app can remind you; this app cannot while it is closed.
export const calendarFile = (doc) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//M_One//EN', 'BEGIN:VEVENT',
  `UID:${doc.id}@m-one`, `DTSTAMP:${doc.updatedAt.replace(/[-:]|\.\d+/g, '')}`,
  `DTSTART;VALUE=DATE:${doc.expires.replaceAll('-', '')}`, `SUMMARY:${escapeIcs(`${doc.name} expires`)}`,
  'BEGIN:VALARM', 'TRIGGER:-P14D', 'ACTION:DISPLAY', 'DESCRIPTION:Expiry in 14 days', 'END:VALARM',
  'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');

export const dueCards = (records, now) => live(records).filter((c) => c.due <= dayOf(now));

export function review(card, knew, now) {
  const box = knew ? Math.min(card.box + 1, GAPS.length - 1) : 0;
  return { ...card, box, due: addDays(now, GAPS[box]), updatedAt: now.toISOString() };
}

export function ranges(records) {
  const found = new Map();
  for (const r of live(records)) {
    const key = JSON.stringify([r.dish.toLowerCase(), r.ingredient.toLowerCase()]);
    const used = Math.round((r.before - r.after) * 10) / 10;
    const old = found.get(key) ?? { dish: r.dish, ingredient: r.ingredient, low: used, high: used, cooks: 0 };
    found.set(key, { ...old, low: Math.min(old.low, used), high: Math.max(old.high, used), cooks: old.cooks + 1 });
  }
  return [...found.values()].sort((a, b) => a.dish.localeCompare(b.dish));
}

const notes = makeTool({
  id: 'notes', title: 'Notes',
  fields: [text('title', 'Title'), long('body', 'Write here')],
  sort: newestFirst,
  line: (r) => ({ title: r.title, detail: r.body }),
  summary: (records) => count(live(records).length, 'note'),
});

const documents = makeTool({
  id: 'documents', title: 'Expiry dates',
  hint: 'Save the name and date only, never ID or card numbers.',
  fields: [text('name', 'What expires (licence, insurance)'), date('expires', 'Expiry date'), text('note', 'Note', { required: false })],
  sort: (a, b) => a.expires.localeCompare(b.expires),
  line: (r, now) => ({
    title: r.name,
    detail: join(r.expires < dayOf(now) ? `Expired ${r.expires}` : `Expires ${r.expires}`, r.note),
  }),
  today: (records, now) => live(records).filter((r) => Date.parse(`${r.expires}T00:00:00`) - now.getTime() <= SOON_DAYS * DAY_MS)
    .sort((a, b) => a.expires.localeCompare(b.expires)).map((r) => {
      const days = Math.round((Date.parse(`${r.expires}T00:00:00`) - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / DAY_MS);
      return days < 0 ? `${r.name} expired ${r.expires}` : `${r.name} expires ${r.expires} (${days} days)`;
    }),
  summary(records, now) {
    const soon = live(records).filter((r) => Date.parse(r.expires) - now.getTime() <= SOON_DAYS * DAY_MS).length;
    return soon ? `${soon} expiring in ${SOON_DAYS} days` : `${live(records).length} saved`;
  },
});

const journal = makeTool({
  id: 'journal', title: 'Trade journal',
  hint: 'A record of trades you made. It places no orders and gives no signals.',
  fields: [date('date', 'Date', { today: true }), text('instrument', 'Instrument'), select('side', 'Side (buy first or sell first)', ['buy', 'sell']),
    number('qty', 'Quantity', 1, 10000000, { integer: true }), money('entry', 'Entry price'), money('exit', 'Exit price'),
    money('charges', 'Charges (optional)', { required: false }), long('note', 'Why you took it, what you learned')],
  sort: newestFirst,
  line: (r) => ({ title: `${r.instrument} ${rupees(pnl(r))}`, detail: join(r.date, `${r.side} ${r.qty}`, r.note) }),
  header: (records, now) => `This month: ${rupees(total(thisMonth(records, now), pnl))} from ${count(thisMonth(records, now).length, 'trade')}.`,
  summary: (records, now) => `${rupees(total(thisMonth(records, now), pnl))} this month`,
});

const hoursThisMonth = (records, now) => Math.round(total(thisMonth(records, now), (r) => r.hours) * 100) / 100;

const hours = makeTool({
  id: 'hours', title: 'Work hours',
  fields: [date('date', 'Date', { today: true }), text('project', 'Project or client'), number('hours', 'Hours', 0.1, 24),
    money('rate', 'Rate per hour (optional)', { required: false })],
  sort: newestFirst,
  line: (r) => ({ title: `${r.project}: ${r.hours} h`, detail: join(r.date, r.rate && formatRupees(Math.round(r.rate * r.hours))) }),
  header: (records, now) => `This month: ${hoursThisMonth(records, now)} h, worth ${formatRupees(Math.round(total(thisMonth(records, now), (r) => r.rate * r.hours)))}.`,
  summary: (records, now) => `${hoursThisMonth(records, now)} h this month`,
});

const clients = makeTool({
  id: 'clients', title: 'Clients',
  fields: [text('name', 'Name'), text('contact', 'Phone or email', { required: false }), date('followup', 'Next follow-up', { required: false }),
    select('status', 'Status', ['lead', 'active', 'done']), long('note', 'Note')],
  sort: (a, b) => (a.followup || '9999').localeCompare(b.followup || '9999'),
  line: (r) => ({ title: r.name, detail: join(r.status, r.followup && `follow up ${r.followup}`, r.contact, r.note) }),
  today: (records, now) => live(records).filter((r) => r.status !== 'done' && r.followup && r.followup <= dayOf(now))
    .map((r) => `${r.name}: follow up ${r.followup}`),
  summary(records, now) {
    const due = live(records).filter((r) => r.status !== 'done' && r.followup && r.followup <= dayOf(now)).length;
    return due ? `${count(due, 'follow-up')} due` : count(live(records).length, 'client');
  },
});

const unpaid = (records) => total(live(records).filter((r) => r.status === 'sent'), (r) => r.amount);

const quotes = makeTool({
  id: 'quotes', title: 'Quotes and invoices',
  hint: 'A tracker, not a tax invoice. Check what an invoice must show before sending one.',
  fields: [date('date', 'Date', { today: true }), text('client', 'Client'), long('item', 'Work or items', { required: true }),
    money('amount', 'Amount'), select('status', 'Status', ['draft', 'sent', 'paid'])],
  sort: newestFirst,
  line: (r) => ({ title: `${r.client}: ${formatRupees(r.amount)}`, detail: join(r.status, r.date, r.item) }),
  today: (records) => live(records).filter((r) => r.status === 'sent').slice(0, 3).map((r) => `${r.client}: ${formatRupees(r.amount)} waiting to be paid`),
  shareText: (r) => `For ${r.client}, ${r.date}\n${r.item}\nAmount: ${formatRupees(r.amount)}`,
  header: (records) => `Waiting to be paid: ${formatRupees(unpaid(records))}.`,
  summary: (records) => `${formatRupees(unpaid(records))} unpaid`,
});

const weekMinutes = (records, now) => total(live(records).filter((r) => r.date >= addDays(now, -6)), (r) => r.minutes);

const study = makeTool({
  id: 'study', title: 'Study timer',
  fields: [date('date', 'Date', { today: true }), text('subject', 'Subject'), number('minutes', 'Minutes', 1, 1440, { integer: true })],
  sort: newestFirst,
  line: (r) => ({ title: `${r.subject}: ${r.minutes} min`, detail: r.date }),
  header: (records, now) => `Last 7 days: ${weekMinutes(records, now)} min.`,
  summary: (records, now) => `${weekMinutes(records, now)} min this week`,
});

const flashcards = makeTool({
  id: 'flashcards', title: 'Flashcards',
  fields: [long('front', 'Question', { required: true }), long('back', 'Answer', { required: true })],
  extra: { box: Number.isInteger, due: isDay },
  initial: (now) => ({ box: 0, due: dayOf(now) }),
  sort: (a, b) => a.due.localeCompare(b.due),
  line: (r) => ({ title: r.front, detail: `Next review ${r.due}` }),
  today(records, now) {
    const n = dueCards(records, now).length;
    return n ? [`${n} card${n === 1 ? '' : 's'} to review`] : [];
  },
  summary: (records, now) => `${dueCards(records, now).length} to review`,
});

const recipes = makeTool({
  id: 'recipes', title: 'Recipe measurer',
  hint: 'Weigh the jar before and after you use it. Cook a dish a few times to see the range.',
  fields: [date('date', 'Date', { today: true }), text('dish', 'Dish'), text('ingredient', 'Ingredient'),
    number('before', 'Jar weight before (g)', 0, 100000), number('after', 'Jar weight after (g)', 0, 100000)],
  check: (r) => { if (r.after >= r.before) throw new Error('The weight after must be less than before.'); },
  sort: newestFirst,
  line: (r) => ({ title: `${r.dish}: ${r.ingredient}`, detail: join(r.date, `${Math.round((r.before - r.after) * 10) / 10} g used`) }),
  header: (records) => ranges(records).map((r) => `${r.dish}, ${r.ingredient}: ${r.low === r.high ? r.low : `${r.low} to ${r.high}`} g (${count(r.cooks, 'cook')})`).join('\n'),
  summary: (records) => count(new Set(live(records).map((r) => r.dish.toLowerCase())).size, 'dish').replace('dishs', 'dishes'),
});

export const LIST_TOOLS = [notes, documents, journal, hours, clients, quotes, study, flashcards, recipes];
export const byId = Object.fromEntries(LIST_TOOLS.map((t) => [t.id, t]));
