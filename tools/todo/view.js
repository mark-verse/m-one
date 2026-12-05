import tool, { input, sorted } from './logic.js';
import { change, newRecord, remove } from '../../core/records.js';
import { attempt, button, el, field, form, say } from '../../ui.js';

function row(record, save) {
  const tick = el('input', { type: 'checkbox', checked: record.done });
  tick.onchange = () => attempt(() => save(change(record, { done: tick.checked }, new Date())));
  const words = el('label', {}, [tick, el('b', { textContent: record.text })]);
  if (record.due) words.append(el('small', { textContent: `Due ${record.due}` }));
  const del = button('Delete', () => {
    if (confirm('Delete this task?')) attempt(() => save(remove(record, new Date())));
  });
  return el('li', { className: record.done ? 'done' : '' }, [words, del]);
}

export async function mount(screen, { store }) {
  const text = field('What needs doing?', { maxLength: 300, required: true });
  const due = field('Due date (optional)', { type: 'date' });
  const list = el('ul');
  const draw = async () => {
    const rows = sorted(await store.all(tool)).map((record) => row(record, save));
    list.replaceChildren(...(rows.length ? rows : [el('li', { textContent: 'Nothing yet. Add your first task.' })]));
  };
  const save = async (record) => {
    await store.save(tool, record);
    await draw();
  };
  screen.append(form([text, due], 'Add task', async () => {
    await save(newRecord(input(text.value, due.value), new Date(), crypto.randomUUID()));
    text.value = '';
    due.value = '';
    say('Task added.');
  }), list);
  await draw();
}
