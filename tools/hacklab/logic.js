// A coin-flip test of a habit on yourself: half the days random "hack" days, scored 1 to 5.
import { freshSeed, seeded, shuffled } from '../../core/random.js';

const MIN_DAYS = 8;
const MAX_DAYS = 60;
const MIN_PER_ARM = 4;
const SIMULATIONS = 4000;
const SIGNIFICANT = 0.05;

export const newSeed = freshSeed;

export function makeSchedule(days, seed) {
  if (!Number.isInteger(days) || days % 2 || days < MIN_DAYS || days > MAX_DAYS) {
    throw new Error(`Use an even number of days from ${MIN_DAYS} to ${MAX_DAYS}.`);
  }
  return shuffled([...'A'.repeat(days / 2), ...'B'.repeat(days / 2)], seeded(seed)).join('');
}

const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

export const parseScores = (text) => text.split(',').map((s) => (s.trim() === '' ? null : Number(s)));

// Difference in the average score (hack days minus normal days), and how often shuffling the labels does as well.
export function analyse({ schedule, scores, minScore, seed }) {
  const given = parseScores(scores);
  const days = [...schedule].map((arm, i) => ({ arm, score: given[i] ?? null })).filter((d) => d.score !== null && !Number.isNaN(d.score));
  const a = days.filter((d) => d.arm === 'A').map((d) => d.score);
  const b = days.filter((d) => d.arm === 'B').map((d) => d.score);
  if (a.length < MIN_PER_ARM || b.length < MIN_PER_ARM) return { verdict: 'too early', diff: null, p: null };
  const diff = mean(b) - mean(a);
  const random = seeded(seed);
  const labels = days.map((d) => d.arm);
  let asBig = 0;
  for (let i = 0; i < SIMULATIONS; i += 1) {
    const mix = shuffled(labels, random);
    const x = days.filter((_, k) => mix[k] === 'A').map((d) => d.score);
    const y = days.filter((_, k) => mix[k] === 'B').map((d) => d.score);
    if (Math.abs(mean(y) - mean(x)) >= Math.abs(diff) - 1e-9) asBig += 1;
  }
  const p = asBig / SIMULATIONS;
  const sure = p < SIGNIFICANT;
  const verdict = sure && diff >= minScore ? 'works' : sure && diff <= -minScore ? 'worse' : 'not proven';
  return { verdict, diff: Math.round(diff * 100) / 100, p };
}
