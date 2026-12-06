// Resamples your own journal results to estimate the chance of a big drawdown. It assumes the future looks like the past.
import { money, number, readInput } from '../../core/fields.js';
import { formatRupees } from '../../core/money.js';
import { live } from '../../core/records.js';
import { seeded } from '../../core/random.js';
import { pnl } from '../list-tools.js';

export const FIELDS = [
  money('capital', 'Your capital (₹)'),
  number('drawdownPct', 'Drawdown to worry about (% of your peak)', 0.1, 100),
  number('trades', 'Number of trades to look ahead', 1, 10000, { integer: true }),
];

const MIN_TRADES = 20;
const SIMULATIONS = 2000;
const SEED = 20261214;

export function ruinChance(journal, values) {
  const { capital, drawdownPct, trades } = readInput(FIELDS, values);
  const results = live(journal).map(pnl);
  if (results.length < MIN_TRADES) throw new Error(`Record at least ${MIN_TRADES} trades in the Trade journal first (you have ${results.length}).`);
  const random = seeded(SEED);
  let hit = 0;
  for (let s = 0; s < SIMULATIONS; s += 1) {
    let equity = capital;
    let peak = capital;
    for (let i = 0; i < trades; i += 1) {
      equity += results[Math.floor(random() * results.length)];
      peak = Math.max(peak, equity);
      if ((peak - equity) / peak >= drawdownPct / 100) {
        hit += 1;
        break;
      }
    }
  }
  return { chance: hit / SIMULATIONS, trades: results.length, capital };
}

function report(data, values) {
  const r = ruinChance(data.journal ?? [], values);
  return [`Chance of a drawdown of ${values.drawdownPct}% or more within ${values.trades} trades: ${Math.round(r.chance * 100)}%.`,
    `Based on ${r.trades} journal trades and ${formatRupees(r.capital)} capital, trading at the size you traded before.`,
    'Past trades are not the future, and a strategy that changes will change this number.'];
}

export default { id: 'ruin', title: 'Ruin risk', summary: () => 'Chance of a big drawdown', fields: FIELDS, report };
