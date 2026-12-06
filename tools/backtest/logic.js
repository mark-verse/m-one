// Checks on a list of trade results (profit or loss per trade, in ₹). It cannot see future data used by mistake.
import { long, number, readInput } from '../../core/fields.js';
import { seeded, shuffled } from '../../core/random.js';

export const FIELDS = [
  long('trades', 'Result of each trade in ₹ (losses with a minus sign)', { required: true, max: 30000 }),
  number('versions', 'How many versions or settings did you try before this one?', 1, 100000, { integer: true }),
  number('extra', 'Extra cost per trade to test (₹)', 0, 100000, { required: false }),
];

const MIN_TRADES = 30;
const MAX_TRADES = 5000;
const BEST = 3;
const SIMULATIONS = 2000;
const SIGNIFICANT = 0.05;
const SEED = 20261206;

const sum = (list) => list.reduce((total, v) => total + v, 0);
const round = (n) => Math.round(n);

function parseTrades(text) {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const numbers = parts.map(Number);
  if (numbers.some((n) => !Number.isFinite(n))) throw new Error('Only numbers, separated by spaces, commas or new lines.');
  if (numbers.length > MAX_TRADES) throw new Error(`Use at most ${MAX_TRADES} trades.`);
  return numbers;
}

export function drawdown(results) {
  let total = 0;
  let peak = 0;
  let worst = 0;
  for (const r of results) {
    total += r;
    peak = Math.max(peak, total);
    worst = Math.max(worst, peak - total);
  }
  return worst;
}

// Chance that resampling the trades gives an average of zero or less.
function luckChance(results, random) {
  let atOrBelowZero = 0;
  for (let i = 0; i < SIMULATIONS; i += 1) {
    let total = 0;
    for (let k = 0; k < results.length; k += 1) total += results[Math.floor(random() * results.length)];
    if (total <= 0) atOrBelowZero += 1;
  }
  return atOrBelowZero / SIMULATIONS;
}

function worstShuffle(results, random) {
  const depths = Array.from({ length: SIMULATIONS }, () => drawdown(shuffled(results, random))).sort((a, b) => a - b);
  return depths[Math.floor(SIMULATIONS * 0.95)];
}

function judge(r) {
  if (r.count < MIN_TRADES) return `Too few trades (${r.count}). Use at least ${MIN_TRADES}.`;
  if (r.average <= 0) return 'Broken: it loses money on average.';
  if (r.withoutBest <= 0 || r.afterCosts <= 0) return 'Fragile: the profit depends on a few trades or on low costs.';
  return r.pAdjusted > SIGNIFICANT ? 'Not proven: luck could explain it.' : 'Believable so far';
}

export function check(values) {
  const { trades, versions, extra } = readInput(FIELDS, values);
  const results = parseTrades(trades);
  const random = seeded(SEED);
  const total = sum(results);
  const best = [...results].sort((a, b) => b - a).slice(0, BEST);
  const p = results.length ? luckChance(results, random) : 1;
  const out = {
    count: results.length, total: round(total), average: total / (results.length || 1),
    winRate: results.filter((r) => r > 0).length / (results.length || 1),
    withoutBest: round(total - sum(best)), afterCosts: round(total - extra * results.length),
    drawdown: round(drawdown(results)), p, pAdjusted: Math.min(1, p * versions),
  };
  out.shuffledDrawdown = results.length ? round(worstShuffle(results, random)) : 0;
  return { ...out, verdict: judge(out) };
}

export function showCheck(values) {
  const r = check(values);
  return [r.verdict, `Trades ${r.count}. Total ₹${r.total}. Winning trades ${Math.round(r.winRate * 100)}%.`,
    `Without the best ${BEST} trades: ₹${r.withoutBest}. After the extra cost: ₹${r.afterCosts}.`,
    `Worst fall in this order: ₹${r.drawdown}. In 19 of 20 other orders the worst fall was at most ₹${r.shuffledDrawdown}.`,
    `Chance the profit is luck: ${Math.round(r.pAdjusted * 100)}%${r.pAdjusted > r.p ? ' (raised for the versions you tried)' : ''}.`,
    'This cannot see future data used by mistake, or costs you left out. It is not advice to trade.'];
}

export default { id: 'backtest', title: 'Backtest check', summary: () => 'Can a result be trusted?' };
