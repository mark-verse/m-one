// One page for the last 7 days, joined from several tools, with how much of the week has any data.
import { formatRupees } from '../../core/money.js';
import { dayOf, live } from '../../core/records.js';
import { pnl } from '../list-tools.js';

const WEEK = 7;
const sum = (list, value) => list.reduce((total, r) => total + value(r), 0);
const back = (now, days) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));

export function weekly(data, now) {
  const [from, before] = [back(now, WEEK - 1), back(now, 2 * WEEK - 1)];
  const inWeek = (list) => live(list ?? []).filter((r) => r.date >= from && r.date <= dayOf(now));
  const hours = inWeek(data.hours);
  const study = inWeek(data.study);
  const spending = inWeek(data.expenses);
  const trades = inWeek(data.journal);
  const earlier = live(data.expenses ?? []).filter((r) => r.date >= before && r.date < from);
  return {
    hours: Math.round(sum(hours, (r) => r.hours) * 100) / 100, studyMinutes: sum(study, (r) => r.minutes),
    spent: sum(spending, (r) => r.paise), spentBefore: sum(earlier, (r) => r.paise), trades: trades.length, pnl: sum(trades, pnl),
    daysWithData: new Set([...hours, ...study, ...spending, ...trades].map((r) => r.date)).size,
  };
}

function report(data, values, now) {
  const w = weekly(data, now);
  const change = w.spentBefore ? ` (${w.spent >= w.spentBefore ? '+' : '-'}${Math.round(Math.abs(w.spent - w.spentBefore) / w.spentBefore * 100)}% on the week before)` : '';
  return [`Data on ${w.daysWithData} of the last ${WEEK} days. Fewer days means this page is only a partial picture.`,
    `Work: ${w.hours} hours logged.`, `Study: ${w.studyMinutes} minutes.`,
    `Spending: ${formatRupees(w.spent)}${change}.`,
    `Trades: ${w.trades}, result ${w.pnl < 0 ? '-' : ''}${formatRupees(Math.abs(w.pnl))}.`];
}

export default { id: 'week', title: 'Week review', summary: () => 'The last 7 days at a glance', report };
