import { dayOf, isDay, isRecord, live } from '../../core/records.js';

const MAX_TEXT = 300;

export function input(text, due) {
  const clean = text.trim();
  if (!clean || clean.length > MAX_TEXT) throw new Error(`Write 1 to ${MAX_TEXT} characters.`);
  if (due && !isDay(due)) throw new Error('Pick a valid date.');
  return { text: clean, done: false, due };
}

// Open before done; among open ones, the earliest date first and undated last.
export const sorted = (records) => live(records).sort((a, b) => Number(a.done) - Number(b.done)
  || (a.due || '9999').localeCompare(b.due || '9999'));

export default {
  id: 'todo',
  title: 'To-do',
  version: 1,
  migrate: (records) => records,
  validate: (r) => isRecord(r) && typeof r.text === 'string' && r.text.length <= MAX_TEXT
    && typeof r.done === 'boolean' && (r.due === '' || isDay(r.due)),
  today(records, now) {
    const from = dayOf(now);
    return sorted(records).filter((r) => !r.done && r.due && r.due <= from)
      .map((r) => `${r.text}: ${r.due < from ? `overdue since ${r.due}` : 'due today'}`);
  },
  summary(records, now) {
    const open = live(records).filter((r) => !r.done);
    if (!open.length) return 'Nothing to do';
    const overdue = open.filter((r) => r.due && r.due < dayOf(now)).length;
    return `${open.length} to do${overdue ? `, ${overdue} overdue` : ''}`;
  },
};
