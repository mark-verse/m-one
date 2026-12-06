// A tool describes its fields once; input checking and record validation follow from that.
import { change, isDay, isRecord, dayOf } from './records.js';
import { parseRupees } from './money.js';

const MAX_TEXT = 200;
const MAX_LONG = 4000;
const maxOf = (f) => f.max ?? (f.type === 'long' ? MAX_LONG : MAX_TEXT);

export const text = (name, label, over = {}) => ({ type: 'text', name, label, required: true, ...over });
export const long = (name, label, over = {}) => ({ type: 'long', name, label, required: false, ...over });
export const number = (name, label, min, max, over = {}) => ({ type: 'number', name, label, min, max, required: true, ...over });
export const money = (name, label, over = {}) => ({ type: 'money', name, label, required: true, ...over });
export const date = (name, label, over = {}) => ({ type: 'date', name, label, required: true, today: false, ...over });
export const select = (name, label, options) => ({ type: 'select', name, label, options, required: true });

function readValue(f, raw) {
  const value = String(raw ?? '').trim();
  const missing = () => { throw new Error(`Fill in: ${f.label}.`); };
  if (!value) {
    if (f.required) missing();
    return f.type === 'money' || f.type === 'number' ? 0 : '';
  }
  if (f.type === 'money') return parseRupees(value);
  if (f.type === 'number') {
    const n = Number(value);
    if (!Number.isFinite(n) || n < f.min || n > f.max || (f.integer && !Number.isInteger(n))) {
      throw new Error(`${f.label} must be ${f.integer ? 'a whole number ' : ''}from ${f.min} to ${f.max}.`);
    }
    return n;
  }
  if (f.type === 'date' && !isDay(value)) throw new Error(`${f.label}: pick a date.`);
  if (f.type === 'select' && !f.options.includes(value)) throw new Error(`${f.label}: pick one.`);
  if (value.length > maxOf(f)) throw new Error(`${f.label} is too long.`);
  return value;
}

function isValid(f, value) {
  if (f.type === 'money') return Number.isInteger(value) && value >= 0;
  if (f.type === 'number') return Number.isFinite(value) && value >= 0 && value <= f.max;
  if (typeof value !== 'string' || value.length > maxOf(f)) return false;
  if (value === '') return !f.required;
  if (f.type === 'date') return isDay(value);
  return f.type !== 'select' || f.options.includes(value);
}

export const readInput = (fields, values) => Object.fromEntries(fields.map((f) => [f.name, readValue(f, values[f.name])]));

export const defaults = (f, now) => (f.type === 'date' && f.today ? dayOf(now) : '');

// extra: {name: check} for values the app sets itself. check: rule spanning several fields.
export function makeTool({ fields, extra = {}, initial = () => ({}), check = () => {}, ...rest }) {
  return {
    version: 1,
    migrate: (records) => records,
    fields,
    input(values, now) {
      const read = readInput(fields, values);
      check(read);
      return { ...read, ...initial(now, read) };
    },
    // Only the typed fields change; values the app set itself stay.
    edit(old, values, now) {
      const read = readInput(fields, values);
      check(read);
      return change(old, read, now);
    },
    validate: (r) => isRecord(r) && fields.every((f) => isValid(f, r[f.name]))
      && Object.entries(extra).every(([name, ok]) => ok(r[name])),
    ...rest,
  };
}
