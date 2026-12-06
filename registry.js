// Every tool, which menu it belongs to, and how to open it. A new tool is one line here.
import todo from './tools/todo/logic.js';
import expenses from './tools/expenses/logic.js';
import { byId } from './tools/list-tools.js';
import { byId as agent } from './tools/agent-tools.js';
import hacklab from './tools/hacklab/tool.js';
import diff from './tools/diff/logic.js';
import backtest from './tools/backtest/logic.js';
import position from './tools/position/logic.js';
import costs from './tools/costs/logic.js';
import options from './tools/options/logic.js';
import gate from './tools/gate/tool.js';
import inbox from './tools/inbox/tool.js';
import importer from './tools/import/logic.js';
import review from './tools/review/logic.js';
import greeks from './tools/greeks/logic.js';
import ruin from './tools/ruin/logic.js';
import turnover from './tools/turnover/logic.js';
import clock from './tools/clock/logic.js';
import moneyreview from './tools/moneyreview/logic.js';
import week from './tools/week/logic.js';
import freelance from './tools/freelance/logic.js';

export const CATEGORIES = [
  { id: 'daily', title: 'Daily' },
  { id: 'trading', title: 'Trading' },
  { id: 'work', title: 'Work' },
  { id: 'learn', title: 'Learn' },
  { id: 'more', title: 'More' },
];

const listView = () => import('./tools/list-view.js');
const calcView = () => import('./tools/calc-view.js');
const reportView = () => import('./tools/report-view.js');
const own = (category, tool, view) => ({ category, tool, view });

export const TOOLS = [
  own('daily', todo, () => import('./tools/todo/view.js')),
  own('daily', expenses, () => import('./tools/expenses/view.js')),
  own('daily', byId.notes, listView),
  own('daily', byId.documents, listView),
  own('daily', agent.paid, listView),
  own('daily', agent.goingout, listView),
  own('daily', agent.onetrip, listView),
  own('daily', agent.calm, listView),
  own('daily', agent.versions, listView),
  own('daily', agent.calledit, listView),
  own('daily', moneyreview, reportView),
  own('daily', week, reportView),
  own('trading', gate, () => import('./tools/gate/view.js')),
  own('trading', position, calcView),
  own('trading', costs, calcView),
  own('trading', options, calcView),
  own('trading', byId.journal, listView),
  own('trading', backtest, calcView),
  own('trading', importer, () => import('./tools/import/view.js')),
  own('trading', review, reportView),
  own('trading', greeks, reportView),
  own('trading', ruin, reportView),
  own('trading', turnover, reportView),
  own('trading', clock, () => import('./tools/clock/view.js')),
  own('work', byId.hours, listView),
  own('work', byId.clients, listView),
  own('work', byId.quotes, listView),
  own('work', agent.ideakiller, listView),
  own('work', freelance, reportView),
  own('learn', byId.study, listView),
  own('learn', byId.flashcards, listView),
  own('learn', byId.recipes, listView),
  own('learn', hacklab, () => import('./tools/hacklab/view.js')),
  own('learn', diff, calcView),
  own('more', inbox, () => import('./tools/inbox/view.js')),
];

// Calculators save nothing, so they are left out of the store and the backup.
export const SAVED = TOOLS.map((t) => t.tool).filter((tool) => tool.validate);
