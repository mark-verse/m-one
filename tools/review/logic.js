// Which of your own habits pay. Small samples are hidden because they show patterns that are not there.
import { formatRupees } from '../../core/money.js';
import { live } from '../../core/records.js';
import { seeded } from '../../core/random.js';
import { pnl } from '../list-tools.js';

const MIN_TRADES = 20;
const RESAMPLES = 1000;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const rupees = (paise) => `${paise < 0 ? '-' : ''}${formatRupees(Math.abs(Math.round(paise)))}`;

export function summary(trades) {
  const results = trades.map(pnl);
  const wins = results.filter((r) => r > 0);
  const lossTotal = -results.filter((r) => r < 0).reduce((s, r) => s + r, 0);
  const total = results.reduce((s, r) => s + r, 0);
  return {
    n: results.length, total, mean: results.length ? total / results.length : 0, winRate: results.length ? wins.length / results.length : 0,
    profitFactor: lossTotal ? wins.reduce((s, r) => s + r, 0) / lossTotal : null,
  };
}

function meanRange(results) {
  const random = seeded(results.length * 7919 + 13);
  const means = Array.from({ length: RESAMPLES }, () => {
    let sum = 0;
    for (let i = 0; i < results.length; i += 1) sum += results[Math.floor(random() * results.length)];
    return sum / results.length;
  }).sort((a, b) => a - b);
  return { low: means[Math.floor(RESAMPLES * 0.05)], high: means[Math.floor(RESAMPLES * 0.95)] };
}

export function bucket(trades, keyOf, min = MIN_TRADES) {
  const groups = new Map();
  for (const t of live(trades)) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);
  return [...groups].map(([key, list]) => (list.length < min ? { key, n: list.length, hidden: true }
    : { key, ...summary(list), ...meanRange(list.map(pnl)), hidden: false })).sort((a, b) => b.n - a.n);
}

export function gateDays(trades, gate) {
  const used = new Set(live(gate).filter((r) => r.kind === 'trade').map((r) => r.date));
  const { n: nWith, mean: meanWith } = summary(trades.filter((t) => used.has(t.date)));
  const { n: nWithout, mean: meanWithout } = summary(trades.filter((t) => !used.has(t.date)));
  return { withGate: { n: nWith, mean: meanWith }, without: { n: nWithout, mean: meanWithout } };
}

function rows(title, list) {
  const out = [`${title}:`];
  for (const r of list) {
    out.push(r.hidden ? `  ${r.key}: ${r.n} trades, too few to say (needs ${MIN_TRADES})`
      : `  ${r.key}: ${r.n} trades, average ${rupees(r.mean)} (likely between ${rupees(r.low)} and ${rupees(r.high)}), wins ${Math.round(r.winRate * 100)}%`);
  }
  return out;
}

function report(data) {
  const trades = live(data.journal ?? []);
  if (trades.length < MIN_TRADES) return [`You have ${trades.length} trades in the Trade journal. Come back with at least ${MIN_TRADES}: fewer would show patterns that are luck.`];
  const all = summary(trades);
  const g = gateDays(trades, data.gate ?? []);
  return [`${all.n} trades, total ${rupees(all.total)}, average ${rupees(all.mean)}, wins ${Math.round(all.winRate * 100)}%, profit factor ${all.profitFactor === null ? 'n/a' : all.profitFactor.toFixed(2)}.`,
    ...rows('By weekday', bucket(trades, (t) => DAYS[new Date(`${t.date}T00:00:00`).getDay()])),
    ...rows('By side', bucket(trades, (t) => t.side)),
    ...rows('By instrument', bucket(trades, (t) => t.instrument).slice(0, 6)),
    `Days you used the Pre-trade gate: ${g.withGate.n} trades, average ${rupees(g.withGate.mean)}. Other days: ${g.without.n} trades, average ${rupees(g.without.mean)}.`,
    'The "likely between" range comes from resampling your own trades. A range that includes zero means you cannot tell yet.'];
}

export default { id: 'review', title: 'Trade review', summary: () => 'Which habits pay', report };
