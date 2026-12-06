// Spending patterns from Expenses: repeats, odd amounts, double entries and where the month is heading.
import { formatRupees } from '../../core/money.js';
import { dayOf, live } from '../../core/records.js';

const UNUSUAL_TIMES = 3;
const MIN_FOR_UNUSUAL = 4;
const NOTE_LENGTH = 30;
const money = (paise) => formatRupees(Math.round(paise));

const normal = (note) => note.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, NOTE_LENGTH);
const monthOf = (r) => r.date.slice(0, 7);
const sum = (list) => list.reduce((total, r) => total + r.paise, 0);
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function groupBy(list, keyOf) {
  const groups = new Map();
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

export function review(expenses, now) {
  const all = live(expenses);
  const thisMonth = dayOf(now).slice(0, 7);
  const last = dayOf(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
  const spent = sum(all.filter((r) => monthOf(r) === thisMonth));
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const subscriptions = [...groupBy(all.filter((r) => r.note.trim()), (r) => `${normal(r.note)}|${r.paise}`)]
    .map(([, list]) => ({ note: normal(list[0].note), paise: list[0].paise, months: new Set(list.map(monthOf)).size }))
    .filter((s) => s.months >= 2).sort((a, b) => b.paise - a.paise);
  const unusual = [...groupBy(all, (r) => r.category)].filter(([, list]) => list.length >= MIN_FOR_UNUSUAL)
    .flatMap(([, list]) => list.filter((r) => r.paise > UNUSUAL_TIMES * median(list.map((x) => x.paise))))
    .map((r) => ({ note: normal(r.note) || r.category, paise: r.paise, category: r.category, date: r.date }));
  const duplicates = [...groupBy(all, (r) => `${r.date}|${r.paise}|${normal(r.note)}`)].filter(([, list]) => list.length > 1)
    .map(([, list]) => ({ note: normal(list[0].note) || list[0].category, paise: list[0].paise, date: list[0].date, times: list.length }));
  const byCategory = [...groupBy(all, (r) => r.category)].map(([category, list]) => [category,
    sum(list.filter((r) => monthOf(r) === thisMonth)), sum(list.filter((r) => monthOf(r) === last))]).sort((a, b) => b[1] - a[1]);
  return { spent, previous: sum(all.filter((r) => monthOf(r) === last)), projection: Math.round((spent / now.getDate()) * daysInMonth), byCategory, subscriptions, unusual, duplicates };
}

function report(data, values, now) {
  const r = review(data.expenses ?? [], now);
  if (!(data.expenses ?? []).length) return ['No expenses yet. Add some in Expenses, or share bank messages into the Inbox.'];
  return [`This month so far: ${money(r.spent)}. At this pace the month ends near ${money(r.projection)}. Last month: ${money(r.previous)}.`,
    'By category (this month, last month):', ...r.byCategory.filter(([, a, b]) => a || b).map(([c, a, b]) => `  ${c}: ${money(a)}, ${money(b)}`),
    r.subscriptions.length ? 'Repeating payments (same note and amount in 2 or more months):' : 'No repeating payments found.',
    ...r.subscriptions.map((s) => `  ${s.note}: ${money(s.paise)} in ${s.months} months`),
    ...(r.unusual.length ? ['Much bigger than usual for the category:', ...r.unusual.map((u) => `  ${u.date} ${u.note}: ${money(u.paise)} (${u.category})`)] : []),
    ...(r.duplicates.length ? ['Possible double entries (same day, amount and note):', ...r.duplicates.map((d) => `  ${d.date} ${d.note}: ${money(d.paise)} x ${d.times}`)] : []),
    'The projection is a straight line, so a single big bill early in the month overstates it.'];
}

export default { id: 'moneyreview', title: 'Money review', summary: () => 'Patterns in your spending', report };
