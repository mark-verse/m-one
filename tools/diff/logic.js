// Compares two versions of a paper you pasted as text, line by line.
import { long, readInput } from '../../core/fields.js';

export const FIELDS = [long('before', 'Old version (paste the text)', { required: true, max: 20000 }),
  long('after', 'New version (paste the text)', { required: true, max: 20000 })];

const NUMBER = /\d[\d,]*(\.\d+)?/g;
const lines = (text) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const numbers = (line) => (line.match(NUMBER) ?? []).map((n) => Number(n.replaceAll(',', '')));
// The same line with its numbers hidden, so "Premium 100" and "Premium 120" are seen as one line that changed.
const shape = (line) => line.replace(NUMBER, '#').toLowerCase();
const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);

export function compare(before, after) {
  const old = lines(before);
  const next = lines(after);
  const left = [...next];
  const changed = [];
  const removed = [];
  for (const line of old) {
    const exact = left.indexOf(line);
    if (exact >= 0) {
      left.splice(exact, 1);
      continue;
    }
    const twin = left.findIndex((l) => shape(l) === shape(line) && !same(numbers(l), numbers(line)));
    if (twin < 0) {
      removed.push(line);
      continue;
    }
    const [now] = left.splice(twin, 1);
    const [a, b] = [numbers(line)[0], numbers(now)[0]];
    changed.push({ before: line, after: now, pct: a ? Math.round(((b - a) / a) * 1000) / 10 : null });
  }
  return { changed, removed, added: left };
}

export function showDiff(values) {
  const { before, after } = readInput(FIELDS, values);
  const r = compare(before, after);
  const out = [`${r.changed.length} changed, ${r.removed.length} removed, ${r.added.length} added.`];
  for (const c of r.changed) out.push(`Changed: ${c.before}  →  ${c.after}${c.pct === null ? '' : ` (${c.pct > 0 ? '+' : ''}${c.pct}%)`}`);
  for (const l of r.removed) out.push(`Removed: ${l}`);
  for (const l of r.added) out.push(`Added: ${l}`);
  out.push('Line breaks in the two texts must match for lines to pair up. Read the original yourself: this is not legal or insurance advice.');
  return out;
}

export default { id: 'diff', title: 'Diff my life', summary: () => 'What changed in a paper' };
