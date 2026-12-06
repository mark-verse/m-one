// Trader turnover by financial year (April to March) from the Trade journal. An estimate to take to an accountant.
import { formatRupees } from '../../core/money.js';
import { live } from '../../core/records.js';
import { gross, pnl } from '../list-tools.js';

const AUDIT_LIMIT_PAISE = 10_00_00_000 * 100; // ₹10 crore, the usual limit with mostly digital transactions
const PROFIT_SHARE = 0.06;

function yearOf(date) {
  const [y, m] = date.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function turnover(journal) {
  const years = new Map();
  for (const t of live(journal)) {
    const y = yearOf(t.date);
    const old = years.get(y) ?? { year: y, trades: 0, turnoverPaise: 0, netPaise: 0 };
    years.set(y, { ...old, trades: old.trades + 1, turnoverPaise: old.turnoverPaise + Math.abs(Math.round((t.exit - t.entry) * t.qty)), netPaise: old.netPaise + pnl(t) });
  }
  return [...years.values()].sort((a, b) => b.year.localeCompare(a.year));
}

const money = (paise) => `${paise < 0 ? '-' : ''}${formatRupees(Math.abs(paise))}`;

function report(data) {
  const rows = turnover(data.journal ?? []);
  if (!rows.length) return ['No trades in the Trade journal yet. Use Import trades to bring them in.'];
  const lines = [];
  for (const r of rows) {
    const share = r.turnoverPaise ? r.netPaise / r.turnoverPaise : 0;
    lines.push(`FY ${r.year}: ${r.trades} trades, turnover ${money(r.turnoverPaise)}, net result ${money(r.netPaise)} (${(share * 100).toFixed(1)}% of turnover).`);
    if (r.turnoverPaise > AUDIT_LIMIT_PAISE) lines.push('  Turnover is above ₹10 crore: an audit is likely needed.');
    else if (r.netPaise > 0 && share < PROFIT_SHARE) lines.push('  Profit is under 6% of turnover: ask your accountant whether an audit applies.');
    if (r.netPaise < 0) lines.push('  A loss can usually be carried forward only if the return is filed on time: confirm with your accountant.');
  }
  lines.push('Turnover here is the sum of the absolute result of each journal trade. Rules and limits change every year: this is an estimate, not tax advice.');
  return lines;
}

export default { id: 'turnover', title: 'Trader turnover', summary: () => 'Turnover and audit check', report };
export { gross };
