// Tools taken from the Mark_0 agent ideas that work on their own, with no AI or server.
import { date, long, makeTool, money, number, select, text } from '../core/fields.js';
import { formatRupees } from '../core/money.js';
import { dayOf, live } from '../core/records.js';

const KINDS = ['writing', 'coding', 'errands', 'chores', 'study', 'other'];
const RECENT = 10;
const MIN_TASKS = 2;
const newest = (a, b) => (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt);
const join = (...parts) => parts.filter(Boolean).join(', ');
const round1 = (n) => Math.round(n * 10) / 10;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const finished = (records, kind) => live(records).filter((r) => r.actual > 0 && (!kind || r.kind === kind)).sort(newest).slice(0, RECENT);

// How many times longer your recent tasks of this kind took than you guessed.
export function correction(records, kind) {
  const done = finished(records, kind);
  if (done.length < MIN_TASKS) return null;
  const factor = done.reduce((sum, r) => sum + r.actual, 0) / done.reduce((sum, r) => sum + r.estimate, 0);
  return { factor: round1(factor), tasks: done.length };
}

const calledit = makeTool({
  id: 'calledit', title: 'Called It',
  hint: 'Guess first, then record how long it really took. After a few tasks you get a corrected guess. Leave "actual" empty until you finish.',
  fields: [date('date', 'Date', { today: true }), text('task', 'Task'), select('kind', 'Kind', KINDS),
    number('estimate', 'Your guess (minutes)', 1, 100000, { integer: true }),
    number('actual', 'Actual minutes (when done)', 1, 100000, { integer: true, required: false })],
  sort: newest,
  line: (r) => ({ title: r.task, detail: join(r.date, r.kind, `guess ${r.estimate} min`, r.actual ? `took ${r.actual} min` : 'not finished') }),
  header: (records) => KINDS.map((k) => [k, correction(records, k)]).filter(([, c]) => c)
    .map(([k, c]) => `${k}: ${c.factor} times your guess (${count(c.tasks, 'task')}). A 3 hour guess becomes ${round1(c.factor * 3)} hours.`).join('\n'),
  summary(records) {
    const all = correction(records);
    return all ? `Usually ${all.factor} times your guess` : 'Record 2 finished tasks';
  },
});

const calm = makeTool({
  id: 'calm', title: 'Calm Me',
  hint: 'Write rules for yourself while you are calm. Search "angry" or "spend" when you need them. If you feel unsafe, call Tele MANAS 14416 or the emergency number 112; this tool cannot help in a crisis.',
  fields: [text('situation', 'When this happens (angry email, big spend)'), long('rule', 'Your own rule', { required: true })],
  sort: newest,
  line: (r) => ({ title: r.situation, detail: `${r.rule}\nWritten ${r.updatedAt.slice(0, 10)}` }),
  summary: (records) => count(live(records).length, 'rule'),
});

export function verdict(idea, now) {
  if (idea.paid >= idea.pass) return 'go';
  return idea.stop < dayOf(now) ? 'stop' : 'testing';
}

const ideakiller = makeTool({
  id: 'ideakiller', title: 'Idea Killer',
  hint: 'Set the pass mark before you test. Count only real payments, not compliments. Check the rules before taking money.',
  fields: [text('idea', 'The idea'), text('who', 'Who would pay'), money('price', 'Price each'),
    number('pass', 'Payments needed to go ahead', 1, 100000, { integer: true }), date('stop', 'Stop date'),
    number('paid', 'Payments so far', 0, 100000, { integer: true, required: false })],
  sort: (a, b) => a.stop.localeCompare(b.stop),
  today: (records, now) => live(records).filter((r) => verdict(r, now) === 'testing' && Date.parse(`${r.stop}T00:00:00`) - now.getTime() <= 7 * 86400000)
    .map((r) => `${r.idea} stops ${r.stop}: ${r.paid} of ${r.pass} paid`),
  line(r, now) {
    const word = { go: 'Go ahead', stop: 'Stop', testing: 'Still testing' }[verdict(r, now)];
    return { title: r.idea, detail: `${word}: ${r.paid} of ${r.pass} payments at ${formatRupees(r.price)}, stop date ${r.stop}. ${r.who}` };
  },
  summary: (records, now) => `${live(records).filter((r) => verdict(r, now) === 'testing').length} testing`,
});

const paid = makeTool({
  id: 'paid', title: 'What did I pay?',
  hint: 'Your own price history for jobs with no price tag. Search before you agree to a quote.',
  fields: [date('date', 'Date', { today: true }), text('job', 'Job'), money('price', 'Price'), text('place', 'Area or seller', { required: false }),
    text('note', 'What was included', { required: false })],
  sort: newest,
  line: (r) => ({ title: `${r.job}: ${formatRupees(r.price)}`, detail: join(r.date, r.place, r.note) }),
  summary: (records) => count(live(records).length, 'price'),
});

const goingout = makeTool({
  id: 'goingout', title: 'Going out?',
  hint: 'Save errands with the place. Search the place before you leave, so one trip does them all.',
  fields: [text('place', 'Place'), text('errand', 'Errand'), text('carry', 'What to take', { required: false })],
  sort: (a, b) => a.place.localeCompare(b.place),
  line: (r) => ({ title: `${r.place}: ${r.errand}`, detail: r.carry && `Take: ${r.carry}` }),
  summary: (records) => count(live(records).length, 'errand'),
});

const onetrip = makeTool({
  id: 'onetrip', title: 'One trip',
  hint: 'Your own checklist per office job. These are not official rules: check the official page, and add what was different after each visit.',
  fields: [text('job', 'Job (licence address change)'), long('papers', 'Papers, copies, photos, fees', { required: true }), long('learned', 'What was different last time')],
  sort: (a, b) => a.job.localeCompare(b.job),
  line: (r) => ({ title: r.job, detail: `${r.papers}${r.learned ? `\nLast time: ${r.learned}` : ''}` }),
  summary: (records) => count(live(records).length, 'checklist'),
});

const versions = makeTool({
  id: 'versions', title: "Everyone's version",
  hint: 'Write each person\'s own words about one event, and ask first. Search the event to see the versions side by side.',
  fields: [text('event', 'Event'), text('person', 'Who is telling it'), long('version', 'Their version', { required: true })],
  sort: (a, b) => a.event.localeCompare(b.event) || a.person.localeCompare(b.person),
  line: (r) => ({ title: `${r.event}: ${r.person}`, detail: r.version }),
  header: (records) => [...new Set(live(records).map((r) => r.event))].map((e) => `${e}: ${count(live(records).filter((r) => r.event === e).length, 'version')}`).join('\n'),
  summary: (records) => count(new Set(live(records).map((r) => r.event)).size, 'event'),
});

export const AGENT_TOOLS = [calledit, calm, ideakiller, paid, goingout, onetrip, versions];
export const byId = Object.fromEntries(AGENT_TOOLS.map((t) => [t.id, t]));
