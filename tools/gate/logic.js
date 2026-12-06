// Your own limits for the day. It cannot block a broker app; it only makes the stop visible.
import { formatRupees } from '../../core/money.js';
import { dayOf, live } from '../../core/records.js';

export const limitOf = (records) => live(records).filter((r) => r.kind === 'limit')
  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;

export function status(records, now) {
  const today = live(records).filter((r) => r.kind === 'trade' && r.date === dayOf(now));
  const lost = today.filter((r) => r.outcome === 'loss');
  const out = { locked: false, trades: today.length, losses: lost.length, lossPaise: lost.reduce((sum, r) => sum + r.paise, 0), reason: '' };
  const limit = limitOf(records);
  if (!limit) return out;
  if (limit.maxLosses && out.losses >= limit.maxLosses) return { ...out, locked: true, reason: `${out.losses} ${out.losses === 1 ? 'loss' : 'losses'} today (limit ${limit.maxLosses})` };
  if (limit.maxLossPaise && out.lossPaise >= limit.maxLossPaise) {
    return { ...out, locked: true, reason: `loss limit ${formatRupees(limit.maxLossPaise)} reached` };
  }
  return out;
}
