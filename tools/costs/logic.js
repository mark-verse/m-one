// NSE charges with Angel One brokerage, copied from Mark_1 config/charges.yaml (read from the
// broker's pages on 2026-11-25). Not yet checked against a real contract note.
// Rates are percents of turnover (premium for options). Same rounding as Mark_1 costs.py.
import { money, number, readInput, select } from '../../core/fields.js';

export const RATES_DATE = '2026-11-25';
const BROKERAGE_CAP = 2000; // paise
const BROKERAGE_MIN = 500;
const CASH_BROKERAGE_PCT = 0.1;
const IPFT_PCT = 0.0000001;
const SEBI_PER_CRORE_PCT = 0.0001; // ₹10 per crore
const GST_PCT = 18;
const DP_PAISE = 2000;

const SEGMENTS = {
  delivery: { cash: true, stt: { buy: 0.1, sell: 0.1 }, exchange: 0.0030699, stamp: 0.015, dp: true },
  intraday: { cash: true, stt: { buy: 0, sell: 0.025 }, exchange: 0.0030699, stamp: 0.003 },
  futures: { stt: { buy: 0, sell: 0.05 }, exchange: 0.0018299, stamp: 0.002 },
  options: { stt: { buy: 0, sell: 0.15 }, exchange: 0.0355299, stamp: 0.003 },
};

export const FIELDS = [
  select('segment', 'Segment', Object.keys(SEGMENTS)),
  number('qty', 'Quantity (units)', 1, 10000000, { integer: true }),
  money('buy', 'Buy price (premium for options)'),
  money('sell', 'Sell price'),
];

// Paise, rounded half up. The small addition guards against values like 0.4999999999.
const pctOf = (paise, pct) => Math.floor((paise * pct) / 100 + 0.5 + 1e-7);

function oneSide(segment, side, turnover) {
  const rate = SEGMENTS[segment];
  const brokerage = rate.cash
    ? Math.max(Math.min(BROKERAGE_CAP, pctOf(turnover, CASH_BROKERAGE_PCT)), BROKERAGE_MIN) : BROKERAGE_CAP;
  const parts = {
    brokerage,
    stt: pctOf(turnover, rate.stt[side]),
    exchange: pctOf(turnover, rate.exchange),
    ipft: pctOf(turnover, IPFT_PCT),
    sebi: pctOf(turnover, SEBI_PER_CRORE_PCT),
    stamp: side === 'buy' ? pctOf(turnover, rate.stamp) : 0,
    dp: rate.dp && side === 'sell' ? DP_PAISE : 0,
  };
  parts.gst = pctOf(parts.brokerage + parts.exchange + parts.sebi + parts.ipft + parts.dp, GST_PCT);
  return { ...parts, total: Object.values(parts).reduce((sum, v) => sum + v, 0) };
}

export function roundTrip(values) {
  const { segment, qty, buy, sell } = readInput(FIELDS, values);
  const bought = oneSide(segment, 'buy', qty * buy);
  const sold = oneSide(segment, 'sell', qty * sell);
  const charges = bought.total + sold.total;
  const gross = (sell - buy) * qty;
  return { buy: bought, sell: sold, charges, gross, net: gross - charges, perUnit: Math.ceil(charges / qty) };
}

export default { id: 'costs', title: 'Trade costs', summary: () => 'Charges on a trade' };
