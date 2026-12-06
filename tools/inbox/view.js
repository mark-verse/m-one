import tool from './tool.js';
import { parseAmount, toExpense, toNote, toTodo } from './logic.js';
import expenses from '../expenses/logic.js';
import todo from '../todo/logic.js';
import { byId } from '../list-tools.js';
import { formatRupees } from '../../core/money.js';
import { live, newRecord, remove } from '../../core/records.js';
import { attempt, button, el, say } from '../../ui.js';

export async function mount(screen, { store }) {
  const list = el('ul');
  const draw = async () => {
    const items = live(await store.all(tool)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    list.replaceChildren(...(items.length ? items.map((item) => row(item)) : [el('li', { textContent: 'Nothing waiting. Share text from another app and choose M_One.' })]));
  };
  // Sorts one item into another tool, then removes it from the inbox.
  const sort = (item, target, fields, label) => attempt(async () => {
    await store.save(target, newRecord(fields, new Date(), crypto.randomUUID()));
    await store.save(tool, remove(item, new Date()));
    say(`Moved to ${label}.`);
    await draw();
  });
  function row(item) {
    const amount = parseAmount(item.text);
    const actions = el('div', { className: 'row' }, [
      button(amount === null ? 'To Expenses (no amount found)' : `To Expenses ${formatRupees(amount)}`,
        () => attempt(() => sort(item, expenses, toExpense(item.text, new Date()), 'Expenses'))),
      button('To Notes', () => sort(item, byId.notes, toNote(item.text), 'Notes')),
      button('To To-do', () => sort(item, todo, toTodo(item.text), 'To-do')),
      button('Delete', () => attempt(async () => {
        await store.save(tool, remove(item, new Date()));
        await draw();
      })),
    ]);
    return el('li', { className: 'stack' }, [el('span', { className: 'pre', textContent: item.text }), actions]);
  }
  screen.append(el('small', { textContent: 'Bank messages can hold account numbers. Delete an item after you sort it.' }), list);
  await draw();
}
