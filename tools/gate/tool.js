import { isDay, isRecord, live } from '../../core/records.js';
import { status } from './logic.js';

const MAX_RULE = 200;
const MAX_COUNT = 1000;
const OUTCOMES = ['win', 'loss'];

const checks = {
  rule: (r) => typeof r.text === 'string' && r.text.length > 0 && r.text.length <= MAX_RULE,
  limit: (r) => Number.isInteger(r.maxLosses) && r.maxLosses >= 0 && r.maxLosses <= MAX_COUNT
    && Number.isInteger(r.maxLossPaise) && r.maxLossPaise >= 0,
  trade: (r) => isDay(r.date) && OUTCOMES.includes(r.outcome) && Number.isInteger(r.paise) && r.paise >= 0,
};

export default {
  id: 'gate',
  title: 'Pre-trade gate',
  version: 1,
  migrate: (records) => records,
  validate: (r) => isRecord(r) && Object.hasOwn(checks, r.kind) && checks[r.kind](r),
  summary(records, now) {
    const s = status(records, now);
    if (s.locked) return 'Locked for today';
    return live(records).some((r) => r.kind === 'rule') ? `${s.trades} paper trades today` : 'Add your rules';
  },
  today(records, now) {
    const s = status(records, now);
    if (s.locked) return [`Gate locked: ${s.reason}. Stop for today.`];
    return s.trades ? [`${s.trades} paper trades today, ${s.losses} losses`] : [];
  },
};
