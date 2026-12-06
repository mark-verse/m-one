// Black-Scholes price, Greeks and implied volatility. It assumes normal returns, so it understates big moves.
import { number, readInput, select } from '../../core/fields.js';

export const FIELDS = [
  select('type', 'Option type', ['call', 'put']),
  number('spot', 'Spot price', 0.01, 10000000),
  number('strike', 'Strike price', 0.01, 10000000),
  number('days', 'Days to expiry', 1, 730, { integer: true }),
  number('rate', 'Interest rate (% a year)', 0, 30, { required: false }),
  number('vol', 'Volatility (% a year), leave empty to work it out from the premium', 0.1, 500, { required: false }),
  number('premium', 'Premium you see (for implied volatility)', 0.01, 10000000, { required: false }),
];

const DAYS_IN_YEAR = 365;
const SQRT_2PI = Math.sqrt(2 * Math.PI);
const VOL_LOW = 0.001;
const VOL_HIGH = 5;

const pdf = (x) => Math.exp(-0.5 * x * x) / SQRT_2PI;

// Abramowitz and Stegun 7.1.26, accurate to about 1e-7.
function cdf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

function terms({ spot, strike, days, rate, vol }) {
  const t = days / DAYS_IN_YEAR;
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * vol * vol) * t) / (vol * Math.sqrt(t));
  return { t, d1, d2: d1 - vol * Math.sqrt(t), discount: Math.exp(-rate * t) };
}

export function price(o) {
  const { d1, d2, discount } = terms(o);
  return o.call ? o.spot * cdf(d1) - o.strike * discount * cdf(d2) : o.strike * discount * cdf(-d2) - o.spot * cdf(-d1);
}

// theta is per day, vega per one volatility point.
export function greeks(o) {
  const { t, d1, d2, discount } = terms(o);
  const decay = -(o.spot * pdf(d1) * o.vol) / (2 * Math.sqrt(t));
  const carry = o.rate * o.strike * discount;
  return {
    delta: o.call ? cdf(d1) : cdf(d1) - 1,
    gamma: pdf(d1) / (o.spot * o.vol * Math.sqrt(t)),
    vega: (o.spot * pdf(d1) * Math.sqrt(t)) / 100,
    theta: (o.call ? decay - carry * cdf(d2) : decay + carry * cdf(-d2)) / DAYS_IN_YEAR,
  };
}

export function impliedVol(o) {
  const at = (vol) => price({ ...o, vol });
  if (o.premium < at(VOL_LOW) || o.premium > at(VOL_HIGH)) return null;
  let [low, high] = [VOL_LOW, VOL_HIGH];
  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    if (at(mid) < o.premium) low = mid; else high = mid;
  }
  return (low + high) / 2;
}

function report(data, values) {
  const v = readInput(FIELDS, values);
  const base = { call: v.type === 'call', spot: v.spot, strike: v.strike, days: v.days, rate: v.rate / 100 };
  const iv = v.premium ? impliedVol({ ...base, premium: v.premium }) : null;
  if (v.premium && iv === null) throw new Error('That premium cannot come from this spot, strike and expiry. Check the numbers.');
  const vol = v.vol ? v.vol / 100 : iv;
  if (!vol) throw new Error('Enter either the volatility or the premium.');
  const g = greeks({ ...base, vol });
  const fair = price({ ...base, vol });
  const move = v.spot * vol * Math.sqrt(v.days / DAYS_IN_YEAR);
  const lines = [`Fair price at ${(vol * 100).toFixed(1)}% volatility: ${fair.toFixed(2)}`,
    iv === null ? '' : `Implied volatility from your premium: ${(iv * 100).toFixed(1)}%`,
    `Delta ${g.delta.toFixed(3)}, gamma ${g.gamma.toFixed(5)}, theta ${g.theta.toFixed(2)} a day, vega ${g.vega.toFixed(2)} per volatility point.`,
    `One standard move to expiry is about ±${move.toFixed(0)} points, so spot would end between ${(v.spot - move).toFixed(0)} and ${(v.spot + move).toFixed(0)} about two times in three.`,
    'A model, not a forecast: real moves have fatter tails, and the premium you typed may be stale.'];
  return lines.filter(Boolean);
}

export default { id: 'greeks', title: 'Greeks and IV', summary: () => 'Price, Greeks, implied vol', fields: FIELDS, report };
