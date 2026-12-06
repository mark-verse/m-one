// Profit or loss at expiry for a set of option legs. Premiums are typed in; nothing is looked up.
import { long, readInput } from '../../core/fields.js';

export const FIELDS = [long('legs', 'One leg per line: buy|sell call|put strike premium quantity', { required: true, max: 1000 })];

const MAX_LEGS = 10;
const LEG = /^(buy|sell)\s+(call|put)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+)$/i;
const FAR = 2;
const TABLE_POINTS = 9;
const UNLIMITED = 'unlimited';

function parseLegs(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Write at least one leg, for example: buy call 24000 120 75');
  if (lines.length > MAX_LEGS) throw new Error(`Use at most ${MAX_LEGS} legs.`);
  return lines.map((line) => {
    const m = LEG.exec(line);
    const qty = m && Number(m[5]);
    if (!m || Number(m[3]) <= 0 || qty < 1) throw new Error(`Cannot read: "${line}". Use: buy call 24000 120 75 (strike, premium, quantity).`);
    return { sign: m[1].toLowerCase() === 'buy' ? 1 : -1, call: m[2].toLowerCase() === 'call', strike: Number(m[3]), premium: Number(m[4]), qty };
  });
}

const valueAt = (legs, price) => legs.reduce((sum, l) => {
  const worth = l.call ? Math.max(0, price - l.strike) : Math.max(0, l.strike - price);
  return sum + l.sign * l.qty * (worth - l.premium);
}, 0);

// The result is a straight line between strikes, so only the strikes (and zero) need checking.
function roots(legs, points, upSlope) {
  const found = [];
  const values = points.map((p) => valueAt(legs, p));
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [values[i], values[i + 1]];
    if (a === 0 && i === 0) continue;
    if ((a < 0 && b >= 0) || (a > 0 && b <= 0)) found.push(points[i] + ((points[i + 1] - points[i]) * a) / (a - b));
  }
  const last = values.at(-1);
  if (upSlope && last * upSlope < 0) found.push(points.at(-1) - last / upSlope);
  return found.map((r) => Math.round(r * 100) / 100);
}

export function payoff(text) {
  const legs = parseLegs(text);
  const strikes = [...new Set(legs.map((l) => l.strike))].sort((a, b) => a - b);
  const points = [0, ...strikes];
  const values = points.map((p) => valueAt(legs, p));
  const upSlope = legs.filter((l) => l.call).reduce((sum, l) => sum + l.sign * l.qty, 0);
  const best = Math.max(...values);
  const worst = Math.min(...values);
  const low = strikes[0] * (1 - 0.05);
  const high = strikes.at(-1) * (1 + 0.05);
  const table = Array.from({ length: TABLE_POINTS }, (_, i) => Math.round(low + ((high - low) * i) / (TABLE_POINTS - 1)))
    .map((price) => ({ price, payoff: Math.round(valueAt(legs, price)) }));
  return {
    net: Math.round(-legs.reduce((sum, l) => sum + l.sign * l.qty * l.premium, 0)),
    maxProfit: upSlope > 0 ? UNLIMITED : Math.round(Math.max(best, 0)),
    maxLoss: upSlope < 0 ? UNLIMITED : Math.round(Math.max(-worst, 0)),
    breakevens: roots(legs, points, upSlope),
    table,
    pastLast: FAR,
  };
}

export function showPayoff(values) {
  const { legs } = readInput(FIELDS, values);
  const r = payoff(legs);
  const money = (v) => (typeof v === 'number' ? `₹${v.toLocaleString('en-IN')}` : v);
  return [`${r.net < 0 ? 'Premium paid' : 'Premium received'}: ${money(Math.abs(r.net))}`,
    `Most you can make: ${money(r.maxProfit)}. Most you can lose: ${money(r.maxLoss)}.`,
    `Breakeven at expiry: ${r.breakevens.length ? r.breakevens.join(' and ') : 'none'}.`,
    ...r.table.map((t) => `At ${t.price}: ${t.payoff < 0 ? '-' : ''}${money(Math.abs(t.payoff))}`),
    'Expiry only, before charges and margin. Check charges in Trade costs. This is a calculation, not advice.'];
}

export default { id: 'options', title: 'Option payoff', summary: () => 'Breakeven and max loss' };
