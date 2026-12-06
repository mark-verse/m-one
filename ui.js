// Small DOM helpers. Typed text only ever goes in through textContent.
export function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export const button = (text, run, className = 'chip') => el('button', { type: 'button', className, textContent: text, onclick: run });

export const say = (message) => { document.getElementById('status').textContent = message; };

// Runs an action and shows what went wrong instead of failing silently.
export async function attempt(action) {
  try {
    await action();
  } catch (err) {
    say(err.message);
  }
}

export function form(fields, submitLabel, onSubmit) {
  const node = el('form', { className: 'form' }, [...fields, el('button', { className: 'go', textContent: submitLabel })]);
  node.addEventListener('submit', (event) => {
    event.preventDefault();
    attempt(onSubmit);
  });
  return node;
}

export const field = (label, props) => el('input', { className: 'box', ariaLabel: label, placeholder: label, ...props });

// One input for a field description, used by every screen that asks for numbers.
export function control(f) {
  const props = { className: 'box', ariaLabel: f.label, name: f.name };
  if (f.type === 'select') return el('select', props, f.options.map((o) => new Option(o)));
  if (f.type === 'long') return el('textarea', { ...props, rows: 8 });
  return el('input', { ...props, inputMode: f.type === 'money' || f.type === 'number' ? 'decimal' : 'text' });
}
