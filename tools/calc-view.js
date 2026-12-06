// The two trading calculators. Nothing is saved.
import { FIELDS as SIZE_FIELDS, positionSize } from './position/logic.js';
import { FIELDS as COST_FIELDS, RATES_DATE, roundTrip } from './costs/logic.js';
import { FIELDS as DIFF_FIELDS, showDiff } from './diff/logic.js';
import { FIELDS as TEST_FIELDS, showCheck } from './backtest/logic.js';
import { FIELDS as LEG_FIELDS, showPayoff } from './options/logic.js';
import { formatRupees } from '../core/money.js';
import { el, form } from '../ui.js';

const rupees = (paise) => `${paise < 0 ? '-' : ''}${formatRupees(Math.abs(paise))}`;

function showSize(values) {
  const r = positionSize(values);
  const lines = [`${r.qty} units`, `Loss at the stop: ${rupees(r.riskPaise)} before charges and slippage.`,
    `Position value: ${rupees(r.valuePaise)}.`];
  if (r.overCapital) lines.push('The position is worth more than your capital.');
  if (!r.qty) lines.push('Even one lot would risk more than you allowed.');
  return lines;
}

function showCosts(values) {
  const r = roundTrip(values);
  const part = (name) => rupees(r.buy[name] + r.sell[name]);
  return [`Charges: ${rupees(r.charges)}`, `Price move needed to cover them: ${rupees(r.perUnit)} per unit.`,
    `Result before charges: ${rupees(r.gross)}. After: ${rupees(r.net)}.`,
    `Brokerage ${part('brokerage')}, STT ${part('stt')}, exchange ${part('exchange')}, stamp ${part('stamp')},`,
    `GST ${part('gst')}, depository ${part('dp')}, other ${rupees(r.buy.sebi + r.sell.sebi + r.buy.ipft + r.sell.ipft)}.`];
}

const CALCULATORS = {
  options: { fields: LEG_FIELDS, run: showPayoff, note: 'Example: buy call 24000 120 75 (strike, premium, quantity). Expiry only; type premiums in yourself.' },
  diff: { fields: DIFF_FIELDS, run: showDiff, note: 'Paste the old and new text of a bill, policy or agreement. Hide ID and account numbers first.' },
  backtest: {
    fields: TEST_FIELDS,
    run: showCheck,
    note: 'Paste what each trade made or lost. The numbers are checked on this phone and go nowhere.',
  },
  position: { fields: SIZE_FIELDS, run: showSize, note: 'A calculation, not advice.' },
  costs: {
    fields: COST_FIELDS,
    run: showCosts,
    note: `NSE and Angel One rates read on ${RATES_DATE}, not yet checked against a contract note. Buy and sell are one order each.`,
  },
};

export async function mount(screen, context, tool) {
  const { fields, run, note } = CALCULATORS[tool.id];
  const inputs = fields.map((f) => (f.type === 'select'
    ? el('select', { className: 'box', ariaLabel: f.label }, f.options.map((o) => new Option(o)))
    : f.type === 'long' ? el('textarea', { className: 'box', ariaLabel: f.label, rows: 8 })
      : el('input', { className: 'box', ariaLabel: f.label, inputMode: 'decimal' })));
  const result = el('p', { className: 'panel pre', hidden: true });
  const labelled = fields.map((f, i) => el('label', {}, [el('small', { textContent: f.label }), inputs[i]]));
  screen.append(el('small', { textContent: note }), form(labelled, 'Work it out', async () => {
    result.hidden = true; // never leave an old answer next to new numbers
    const values = Object.fromEntries(fields.map((f, i) => [f.name, inputs[i].value]));
    result.textContent = run(values).join('\n');
    result.hidden = false;
  }), result);
}
