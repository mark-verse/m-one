import { dayOf, isDay, isRecord, live } from '../../core/records.js';
import { formatRupees, parseRupees } from '../../core/money.js';

export const CATEGORIES = ['food', 'travel', 'bills', 'shopping', 'health', 'other'];
const MAX_NOTE = 200;

export function input(amount, category, note, date) {
  if (!CATEGORIES.includes(category)) throw new Error('Pick a category.');
  if (!isDay(date)) throw new Error('Pick a date.');
  return { paise: parseRupees(amount), category, note: note.trim().slice(0, MAX_NOTE), date };
}

const thisMonth = (records, now) => live(records).filter((r) => r.date.startsWith(dayOf(now).slice(0, 7)));
const sum = (records) => records.reduce((total, r) => total + r.paise, 0);

export const monthTotal = (records, now) => sum(thisMonth(records, now));

export function byCategory(records, now) {
  const month = thisMonth(records, now);
  return CATEGORIES.map((c) => [c, sum(month.filter((r) => r.category === c))])
    .filter(([, paise]) => paise > 0).sort((a, b) => b[1] - a[1]);
}

export default {
  id: 'expenses',
  title: 'Expenses',
  version: 1,
  migrate: (records) => records,
  validate: (r) => isRecord(r) && Number.isInteger(r.paise) && r.paise > 0 && CATEGORIES.includes(r.category)
    && typeof r.note === 'string' && r.note.length <= MAX_NOTE && isDay(r.date),
  summary: (records, now) => `${formatRupees(monthTotal(records, now))} this month`,
};
