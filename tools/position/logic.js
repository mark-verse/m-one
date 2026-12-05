// How many units keep the loss at the stop within the chosen risk. Charges and slippage are not included.
import { number, readInput, money } from '../../core/fields.js';

export const FIELDS = [
  money('capital', 'Your capital (₹)'),
  number('riskPct', 'Risk on this trade (% of capital)', 0.01, 100),
  money('entry', 'Entry price'),
  money('stop', 'Stop price'),
  number('lot', 'Lot size (1 for shares)', 1, 100000, { integer: true }),
];

export function positionSize(values) {
  const { capital, riskPct, entry, stop, lot } = readInput(FIELDS, values);
  const perUnit = Math.abs(entry - stop);
  if (!perUnit) throw new Error('The stop must differ from the entry.');
  const allowed = Math.floor((capital * riskPct) / 100);
  const qty = Math.floor(Math.floor(allowed / perUnit) / lot) * lot;
  return { qty, riskPaise: qty * perUnit, valuePaise: qty * entry, overCapital: qty * entry > capital };
}

export default { id: 'position', title: 'Position size', summary: () => 'Units for your risk' };
