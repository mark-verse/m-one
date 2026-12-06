import { newTrips, parseFills, roundTrips, toJournal } from './logic.js';
import { byId } from '../list-tools.js';
import { formatRupees } from '../../core/money.js';
import { live, newRecord } from '../../core/records.js';
import { attempt, button, el, say } from '../../ui.js';

const PREVIEW = 15;
const journal = byId.journal;

function describe(result, fresh, fills) {
  const lines = [`${fills} fills read. ${result.trips.length} round trips, ${fresh.length} new, ${result.trips.length - fresh.length} already imported.`];
  for (const t of fresh.slice(0, PREVIEW)) lines.push(`${t.date} ${t.instrument} ${t.side} ${t.qty}: ${t.entry} to ${t.exit}`);
  if (fresh.length > PREVIEW) lines.push(`...and ${fresh.length - PREVIEW} more.`);
  for (const o of result.open) lines.push(`Still open, not imported: ${o.instrument} ${o.side} ${o.qty}`);
  lines.push('Charges are not in the file. Add them in the Journal or use Trade costs.');
  return lines;
}

export async function mount(screen, { store }) {
  const file = el('input', { type: 'file', className: 'box', accept: '.csv,text/csv,text/plain', ariaLabel: 'Trade file' });
  const preview = el('p', { className: 'panel pre', hidden: true });
  const go = button('', () => {}, 'go');
  go.hidden = true;
  let pending = [];

  async function read() {
    pending = [];
    preview.hidden = true;
    go.hidden = true;
    if (!file.files[0]) throw new Error('Choose a trade file first.');
    const fills = parseFills(await file.files[0].text());
    const result = roundTrips(fills);
    const fresh = newTrips(result.trips, live(await store.all(journal)));
    pending = fresh;
    preview.textContent = describe(result, fresh, fills.length).join('\n');
    preview.hidden = false;
    go.textContent = `Import ${fresh.length} trades`;
    go.hidden = !fresh.length;
  }

  go.onclick = () => attempt(async () => {
    const records = pending.map((t) => newRecord(journal.input(toJournal(t), new Date()), new Date(), crypto.randomUUID()));
    for (const r of records) await store.save(journal, r);
    say(`Imported ${records.length} trades into the Trade journal.`);
    pending = [];
    go.hidden = true;
  });
  file.onchange = () => attempt(read);
  screen.append(el('small', { textContent: 'Choose a tradebook CSV from your broker. You see what will be added before anything is saved. Nothing leaves this phone.' }),
    file, button('Read the file', () => attempt(read)), preview, go,
    el('small', { textContent: `Totals in the preview use the prices in the file, e.g. ${formatRupees(150000)}.` }));
}
