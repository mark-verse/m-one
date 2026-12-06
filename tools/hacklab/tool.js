import { makeTool, number, text } from '../../core/fields.js';
import { dayOf, live } from '../../core/records.js';
import { makeSchedule, newSeed } from './logic.js';

const MAX_SCORES = 130;
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// The random schedule is made once, when the test starts, and never changes.
function start(now, read) {
  const seed = newSeed();
  return { start: dayOf(now), seed, schedule: makeSchedule(read.days, seed), scores: '' };
}

export default makeTool({
  id: 'hacklab', title: 'Hack Lab',
  fields: [text('name', 'Habit'), number('days', 'Days', 8, 60, { integer: true }), number('minScore', 'Points better', 0.1, 4)],
  extra: {
    start: isDay,
    seed: Number.isInteger,
    schedule: (v) => typeof v === 'string' && /^[AB]+$/.test(v),
    scores: (v) => typeof v === 'string' && v.length <= MAX_SCORES,
  },
  initial: start,
  summary: (records) => `${live(records).length} tests`,
});
