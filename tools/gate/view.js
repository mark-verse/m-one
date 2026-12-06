import tool from './tool.js';
import { limitOf, status } from './logic.js';
import { parseRupees, formatRupees } from '../../core/money.js';
import { dayOf, live, newRecord, remove } from '../../core/records.js';
import { attempt, button, el, field, form, say } from '../../ui.js';

export async function mount(screen, { store }) {
  const body = el('div');
  const ticks = new Set();
  const draw = async () => {
    const records = await store.all(tool);
    const rules = live(records).filter((r) => r.kind === 'rule');
    const s = status(records, new Date());
    body.replaceChildren(statusBox(s, rules, records), rulesBox(rules), limitsBox(limitOf(records)));
  };
  const add = async (fields) => {
    await store.save(tool, newRecord(fields, new Date(), crypto.randomUUID()));
    await draw();
  };

  function statusBox(s, rules, records) {
    const box = el('div', { className: 'panel stack' });
    if (s.locked) {
      box.append(el('b', { textContent: `Locked for today: ${s.reason}.` }), el('small', { textContent: 'Close the trading app. This tool cannot block it for you.' }));
      return box;
    }
    box.append(el('b', { textContent: `Today: ${s.trades} paper trades, ${s.losses} losses, ${formatRupees(s.lossPaise)} lost.` }));
    if (!rules.length) {
      box.append(el('small', { textContent: 'Add your rules below first. Tick each one before every paper trade.' }));
      return box;
    }
    const log = el('button', { className: 'go', textContent: 'Log a paper trade', disabled: ticks.size < rules.length });
    const boxes = rules.map((r) => {
      const tick = el('input', { type: 'checkbox', checked: ticks.has(r.id) });
      tick.onchange = () => {
        if (tick.checked) ticks.add(r.id); else ticks.delete(r.id);
        log.disabled = ticks.size < rules.length;
      };
      return el('label', {}, [tick, r.text]);
    });
    const outcome = el('select', { className: 'box', ariaLabel: 'Outcome' }, [new Option('win'), new Option('loss')]);
    const amount = field('Amount in ₹ (0 if flat)', { inputMode: 'decimal' });
    log.onclick = () => attempt(async () => {
      const paise = amount.value.trim() && Number(amount.value) !== 0 ? parseRupees(amount.value) : 0;
      ticks.clear();
      await add({ kind: 'trade', date: dayOf(new Date()), outcome: outcome.value, paise });
      say('Logged. Tick your rules again before the next one.');
    });
    box.append(...boxes, outcome, amount, log);
    return box;
  }

  function rulesBox(rules) {
    const list = el('ul', {}, rules.map((r) => el('li', {}, [el('span', { textContent: r.text }),
      button('Delete', () => attempt(async () => {
        await store.save(tool, remove(r, new Date()));
        await draw();
      }))])));
    const text = field('A rule (stop is set, risk is 1% or less)', { maxLength: 200 });
    return el('div', {}, [el('h2', { textContent: 'Your rules' }), list,
      form([text], 'Add rule', async () => {
        if (!text.value.trim()) throw new Error('Write the rule first.');
        await add({ kind: 'rule', text: text.value.trim() });
        text.value = '';
      })]);
  }

  function limitsBox(limit) {
    const losses = field('Stop after this many losses', { inputMode: 'numeric', value: limit?.maxLosses ?? '' });
    const rupees = field('Or after losing this much (₹)', { inputMode: 'decimal', value: limit ? limit.maxLossPaise / 100 : '' });
    return el('div', {}, [el('h2', { textContent: 'Daily limits' }),
      form([losses, rupees], 'Save limits', async () => {
        const maxLosses = Number(losses.value || 0);
        if (!Number.isInteger(maxLosses) || maxLosses < 0) throw new Error('Losses must be a whole number.');
        await add({ kind: 'limit', maxLosses, maxLossPaise: rupees.value.trim() ? parseRupees(rupees.value) : 0 });
        say('Limits saved.');
      })]);
  }

  screen.append(el('small', { textContent: 'Paper trades only. You enforce the stop yourself.' }), body);
  await draw();
}
