// One screen for every list tool: add or edit form, search, and the list.
import { live, newRecord, remove } from '../core/records.js';
import { defaults } from '../core/fields.js';
import { attempt, button, el, say } from '../ui.js';
import { extras } from './extras.js';

const SHOWN = 100;

function control(f) {
  const props = { className: 'box', ariaLabel: f.label, name: f.name };
  if (f.type === 'select') return el('select', props, f.options.map((o) => new Option(o)));
  if (f.type === 'long') return el('textarea', { ...props, rows: 3 });
  const type = f.type === 'date' ? 'date' : 'text';
  const inputMode = f.type === 'money' || f.type === 'number' ? 'decimal' : 'text';
  return el('input', { ...props, type, inputMode });
}

function makeForm(tool, onSubmit) {
  const inputs = tool.fields.map(control);
  const submit = el('button', { className: 'go', textContent: 'Add' });
  const cancel = button('Cancel edit', () => fill());
  const node = el('form', { className: 'form' }, [
    ...tool.fields.map((f, i) => el('label', {}, [el('small', { textContent: f.label }), inputs[i]])),
    el('div', { className: 'row end' }, [cancel, submit]),
  ]);
  let editing = null;
  function fill(record = null) {
    editing = record;
    tool.fields.forEach((f, i) => {
      const value = record ? record[f.name] : defaults(f, new Date());
      if (f.type === 'money') inputs[i].value = value ? value / 100 : '';
      else inputs[i].value = value === '' && f.type === 'select' ? f.options[0] : value;
    });
    submit.textContent = record ? 'Save changes' : 'Add';
    cancel.hidden = !record;
  }
  node.onsubmit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(tool.fields.map((f, i) => [f.name, inputs[i].value]));
    attempt(async () => {
      await onSubmit(values, editing);
      fill();
    });
  };
  fill();
  return { node, fill };
}

function row(tool, record, { save, edit }) {
  const { title, detail } = tool.line(record, new Date());
  const words = el('span', {}, [el('b', { textContent: title }), el('small', { textContent: detail })]);
  const actions = el('div', { className: 'row' }, [
    button('Edit', () => edit(record)),
    button('Delete', () => {
      if (confirm('Delete this?')) attempt(() => save(remove(record, new Date())));
    }),
  ]);
  for (const extra of extras.rowActions(tool, record)) actions.append(extra);
  return el('li', { className: 'stack' }, [words, actions]);
}

export async function mount(screen, { store }, tool) {
  const head = el('p', { className: 'panel pre' });
  const top = el('div');
  const list = el('ul');
  const search = el('input', { className: 'box', placeholder: 'Search', ariaLabel: 'Search' });
  const save = async (record) => {
    await store.save(tool, record);
    await draw();
  };
  const form = makeForm(tool, async (values, old) => {
    await save(old ? tool.edit(old, values, new Date()) : newRecord(tool.input(values, new Date()), new Date(), crypto.randomUUID()));
    say('Saved.');
  });
  const edit = (record) => {
    form.fill(record);
    form.node.scrollIntoView();
  };
  async function draw() {
    const records = await store.all(tool);
    const text = tool.header?.(records, new Date()) ?? '';
    head.textContent = text;
    head.hidden = !text;
    const wanted = search.value.toLowerCase();
    const found = live(records).sort(tool.sort)
      .filter((r) => JSON.stringify(tool.line(r, new Date())).toLowerCase().includes(wanted));
    const rows = found.slice(0, SHOWN).map((r) => row(tool, r, { save, edit }));
    list.replaceChildren(...(rows.length ? rows : [el('li', { textContent: 'Nothing here yet.' })]));
  }
  search.oninput = () => attempt(draw);
  if (tool.hint) screen.append(el('small', { textContent: tool.hint }));
  screen.append(head, top, form.node, search, list);
  await extras.top(top, tool, { store, save, draw });
  await draw();
}
