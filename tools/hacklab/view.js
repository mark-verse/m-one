import tool from './tool.js';
import { analyse, parseScores } from './logic.js';
import { change, live, newRecord, remove } from '../../core/records.js';
import { attempt, button, el, field, form, say } from '../../ui.js';

const DAY_MS = 86400000;
const SCORES = ['1', '2', '3', '4', '5'];

const dayNumber = (test, now) => Math.floor((now.getTime() - Date.parse(`${test.start}T00:00:00`)) / DAY_MS);

function card(test, save, now) {
  const day = dayNumber(test, now);
  const over = day >= test.days;
  const box = el('div', { className: 'panel stack' }, [el('b', { textContent: test.name }),
    el('small', { textContent: `${test.days} days from ${test.start}. You need at least ${test.minScore} points better, and luck an unlikely cause.` })]);
  if (over) {
    const r = analyse({ schedule: test.schedule, scores: test.scores, minScore: test.minScore, seed: test.seed });
    const words = { works: 'Works for you.', worse: 'Worse for you.', 'not proven': 'Not proven: drop it or try again.', 'too early': 'Too few scores to tell.' };
    box.append(el('p', { textContent: `${words[r.verdict]}${r.diff === null ? '' : ` Difference ${r.diff} points; luck explains it ${Math.round(r.p * 100)}% of the time.`}` }));
  } else if (day >= 0) {
    const hack = test.schedule[day] === 'B';
    const rate = el('select', { className: 'box', ariaLabel: 'Score for today' }, SCORES.map((s) => new Option(s)));
    const given = parseScores(test.scores);
    box.append(el('p', { textContent: `Day ${day + 1}: ${hack ? 'do the hack today.' : 'a normal day, no hack.'}` }),
      el('small', { textContent: 'Results stay hidden until the last day.' }),
      el('div', { className: 'row' }, [rate, button(given[day] == null ? 'Save today\'s score' : 'Change today\'s score', () => attempt(async () => {
        given[day] = Number(rate.value);
        await save(change(test, { scores: Array.from({ length: test.days }, (_, i) => given[i] ?? '').join(',') }, new Date()));
      }), 'go')]));
  }
  box.append(button('Delete', () => { if (confirm('Delete this test?')) attempt(() => save(remove(test, new Date()))); }));
  return box;
}

export async function mount(screen, { store }) {
  const name = field('The habit to test (phone out of the bedroom)', { maxLength: 200 });
  const days = field('Days (even number, 8 to 60)', { inputMode: 'numeric', value: '28' });
  const min = field('Points better it must be (on 1 to 5)', { inputMode: 'decimal', value: '0.5' });
  const list = el('div', { className: 'form' });
  const draw = async () => {
    const tests = live(await store.all(tool));
    list.replaceChildren(...(tests.length ? tests.map((t) => card(t, save, new Date())) : [el('p', { textContent: 'No tests yet.' })]));
  };
  const save = async (record) => {
    await store.save(tool, record);
    await draw();
  };
  screen.append(el('small', { textContent: 'A random half of the days are hack days. Score each day 1 to 5. Do not test medicines or medical diets; ask a doctor.' }),
    form([name, days, min], 'Start the test', async () => {
      const values = { name: name.value, days: days.value, minScore: min.value };
      await save(newRecord(tool.input(values, new Date()), new Date(), crypto.randomUUID()));
      say('Test started. Day 1 is today.');
    }), list);
  await draw();
}
