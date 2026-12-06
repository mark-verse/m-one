// Text shared into M_One from other apps waits here until you sort it.
import { dayOf } from '../../core/records.js';
import { parseRupees } from '../../core/money.js';

const MAX_SHARED = 2000;
const MAX_NOTE = 200;
const MAX_TODO = 300;
const MAX_TITLE = 60;
const LOOKBACK = 20;
const AMOUNT = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/gi;
const BALANCE = /bal|avl|available/i;

export function fromShare(params) {
  return ['title', 'text', 'url'].map((key) => (params.get(key) ?? '').trim()).filter(Boolean).join(' ').slice(0, MAX_SHARED);
}

// The first rupee amount that is not a balance. Returns paise, or null.
export function parseAmount(text) {
  for (const match of text.matchAll(AMOUNT)) {
    if (BALANCE.test(text.slice(Math.max(0, match.index - LOOKBACK), match.index))) continue;
    try {
      return parseRupees(match[1]);
    } catch {
      // zero or a malformed number: try the next one
    }
  }
  return null;
}

export function toExpense(text, now) {
  const paise = parseAmount(text);
  if (paise === null) throw new Error('No amount found in this text. Add it by hand in Expenses.');
  return { paise, category: 'other', note: text.slice(0, MAX_NOTE), date: dayOf(now) };
}

export const toNote = (text) => ({ title: text.split('\n')[0].slice(0, MAX_TITLE) || 'Shared note', body: text });

export const toTodo = (text) => ({ text: text.slice(0, MAX_TODO), done: false, due: '' });
