import tool, { byCategory, CATEGORIES, input, monthTotal } from './logic.js';
import { formatRupees } from '../../core/money.js';
import { dayOf, live, newRecord, remove } from '../../core/records.js';
import { attempt, button, el, field, form, say } from '../../ui.js';

const SHOWN = 50;

function row(record, save) {
  const words = el('span', {}, [
    el('b', { textContent: `${formatRupees(record.paise)} ${record.category}` }),
    el('small', { textContent: [record.date, record.note].filter(Boolean).join(', ') }),
  ]);
  const del = button('Delete', () => {
    if (confirm('Delete this expense?')) attempt(() => save(remove(record, new Date())));
  });
  return el('li', {}, [words, del]);
}

function makeFields() {
  const amount = field('Amount in ₹', { inputMode: 'decimal', required: true });
  const category = el('select', { className: 'box', ariaLabel: 'Category' }, CATEGORIES.map((c) => new Option(c)));
  const note = field('Note (optional)', { maxLength: 200 });
  const date = field('Date', { type: 'date', value: dayOf(new Date()), required: true });
  return { amount, category, note, date };
}

export async function mount(screen, { store }) {
  const f = makeFields();
  const total = el('p', { className: 'panel' });
  const list = el('ul');
  const draw = async () => {
    const records = await store.all(tool);
    const now = new Date();
    const parts = byCategory(records, now).map(([c, paise]) => el('small', { textContent: `${c}: ${formatRupees(paise)}` }));
    total.replaceChildren(el('span', { className: 'total', textContent: formatRupees(monthTotal(records, now)) }),
      el('small', { textContent: 'spent this month' }), ...parts);
    const newest = live(records).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
    list.replaceChildren(...newest.slice(0, SHOWN).map((record) => row(record, save)));
  };
  const save = async (record) => {
    await store.save(tool, record);
    await draw();
  };
  screen.append(total, form([f.amount, f.category, f.note, f.date], 'Add expense', async () => {
    const values = input(f.amount.value, f.category.value, f.note.value, f.date.value);
    await save(newRecord(values, new Date(), crypto.randomUUID()));
    f.amount.value = '';
    f.note.value = '';
    say('Expense added.');
  }), list);
  await draw();
}
