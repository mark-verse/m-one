// What each client really pays per hour, matching the "project" in Work hours to the client in Quotes by name.
import { formatRupees } from '../../core/money.js';
import { live } from '../../core/records.js';

const key = (name) => name.trim().toLowerCase();

export function freelance(data) {
  const rows = new Map();
  const row = (name) => rows.get(name) ?? { name, hours: 0, paidPaise: 0, unpaidPaise: 0 };
  for (const h of live(data.hours ?? [])) rows.set(key(h.project), { ...row(key(h.project)), hours: row(key(h.project)).hours + h.hours });
  for (const q of live(data.quotes ?? [])) {
    const r = row(key(q.client));
    if (q.status === 'paid') rows.set(r.name, { ...r, paidPaise: r.paidPaise + q.amount });
    if (q.status === 'sent') rows.set(r.name, { ...r, unpaidPaise: r.unpaidPaise + q.amount });
  }
  return [...rows.values()].map((r) => ({ ...r, hours: Math.round(r.hours * 100) / 100, perHour: r.hours > 0 && r.paidPaise > 0 ? Math.round(r.paidPaise / r.hours) : null }))
    .sort((a, b) => b.paidPaise - a.paidPaise);
}

function report(data) {
  const rows = freelance(data);
  if (!rows.length) return ['Log hours in Work hours and quotes in Quotes and invoices. Use the same name for the project and the client.'];
  return ['Per client (hours, paid, waiting, paid per hour):',
    ...rows.map((r) => `  ${r.name}: ${r.hours} h, ${formatRupees(r.paidPaise)} paid, ${formatRupees(r.unpaidPaise)} waiting, ${r.perHour === null ? 'no rate yet' : `${formatRupees(r.perHour)} an hour`}`),
    'Names must match exactly (ignoring capitals), or hours and money will not meet.'];
}

export default { id: 'freelance', title: 'Freelance check', summary: () => 'Real rupees per hour', report };
