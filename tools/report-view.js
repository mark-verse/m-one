// Screen for tools that work something out from your other tools' data, with or without a few inputs.
import { loadAll } from '../screens.js';
import { control } from '../ui.js';
import { attempt, el, form } from '../ui.js';

export async function mount(screen, { store }, tool) {
  const out = el('p', { className: 'panel pre', hidden: true });
  const show = async (values) => {
    out.hidden = true; // never leave an old answer next to new numbers
    out.textContent = tool.report(await loadAll(store), values, new Date()).join('\n');
    out.hidden = false;
  };
  if (!tool.fields) {
    screen.append(out);
    await attempt(() => show({}));
    return;
  }
  const inputs = tool.fields.map(control);
  const labelled = tool.fields.map((f, i) => el('label', {}, [el('small', { textContent: f.label }), inputs[i]]));
  screen.append(form(labelled, 'Work it out', () => show(Object.fromEntries(tool.fields.map((f, i) => [f.name, inputs[i].value])))), out);
}
