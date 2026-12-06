// Turns a broker trade file into round trips for the Trade journal. Prices and quantities come from the file.
const HEADERS = {
  symbol: ['symbol', 'tradingsymbol', 'scrip', 'instrument', 'security', 'scripname'],
  date: ['tradedate', 'date', 'orderexecutiontime', 'tradetime', 'time'],
  side: ['tradetype', 'buysell', 'side', 'transactiontype', 'type', 'action'],
  qty: ['quantity', 'qty', 'tradedquantity'],
  price: ['price', 'tradeprice', 'avgprice', 'rate', 'averageprice'],
  ref: ['tradeid', 'orderid', 'tradenumber'],
};
const REQUIRED = ['symbol', 'date', 'side', 'qty', 'price'];
const SIDES = { buy: 'buy', b: 'buy', sell: 'sell', s: 'sell' };
const MAX_ROWS = 20000;

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endCell = () => { row.push(cell); cell = ''; };
  const endRow = () => { endCell(); if (row.some((c) => c.trim())) rows.push(row); row = []; };
  const clean = text.replace(/^﻿/, '');
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  endRow();
  return rows;
}

const norm = (header) => header.toLowerCase().replace(/[^a-z0-9]/g, '');

function findColumns(headers) {
  const names = headers.map(norm);
  const columns = {};
  for (const [key, synonyms] of Object.entries(HEADERS)) {
    const found = synonyms.map((s) => names.indexOf(s)).find((i) => i >= 0);
    if (found !== undefined) columns[key] = found;
  }
  const missing = REQUIRED.filter((key) => !(key in columns));
  if (missing.length) throw new Error(`Could not find these columns: ${missing.join(', ')}. The file needs symbol, date, buy or sell, quantity and price columns.`);
  return columns;
}

function readDate(value, line) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(value.trim());
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3], local[2].padStart(2, '0'), local[1].padStart(2, '0')] : [];
  if (!y || Number(m) < 1 || Number(m) > 12 || Number(d) < 1 || Number(d) > 31) throw new Error(`Row ${line}: cannot read the date "${value}".`);
  return `${y}-${m}-${d}`;
}

const number = (value) => Number(String(value).replace(/,/g, '').trim());

export function parseFills(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('The file is empty or has no trades.');
  if (rows.length > MAX_ROWS) throw new Error(`Use a file with at most ${MAX_ROWS} trades.`);
  const c = findColumns(rows[0]);
  return rows.slice(1).map((row, i) => {
    const line = i + 2;
    const side = SIDES[String(row[c.side]).trim().toLowerCase()];
    if (!side) throw new Error(`Row ${line}: trade type must be buy or sell.`);
    const qty = number(row[c.qty]);
    const price = number(row[c.price]);
    if (!Number.isInteger(qty) || qty < 1 || !(price > 0)) throw new Error(`Row ${line}: quantity must be a whole number and price above zero.`);
    return { symbol: row[c.symbol].trim(), date: readDate(row[c.date], line), side, qty, price, ref: c.ref === undefined ? `row${line}` : row[c.ref].trim() };
  });
}

const hash = (text) => [...text].reduce((h, ch) => ((h * 33) ^ ch.codePointAt(0)) >>> 0, 5381).toString(36);
const round2 = (n) => Math.round(n * 100) / 100;

// First in, first out. A trip is every share or lot bought and sold (or sold and bought) on the same day, averaged.
export function roundTrips(fills) {
  const queues = new Map();
  const chunks = [];
  for (const fill of fills) {
    const queue = queues.get(fill.symbol) ?? [];
    queues.set(fill.symbol, queue);
    let left = fill.qty;
    while (left > 0 && queue.length && queue[0].side !== fill.side) {
      const lot = queue[0];
      const used = Math.min(left, lot.qty);
      chunks.push({ symbol: fill.symbol, side: lot.side, qty: used, entry: lot.price, exit: fill.price, date: fill.date, refs: [lot.ref, fill.ref] });
      lot.qty -= used;
      left -= used;
      if (!lot.qty) queue.shift();
    }
    if (left > 0) queue.push({ side: fill.side, qty: left, price: fill.price, ref: fill.ref });
  }
  const groups = new Map();
  for (const ch of chunks) {
    const key = `${ch.symbol}|${ch.side}|${ch.date}`;
    const g = groups.get(key) ?? { symbol: ch.symbol, side: ch.side, date: ch.date, qty: 0, entryValue: 0, exitValue: 0, refs: [] };
    groups.set(key, { ...g, qty: g.qty + ch.qty, entryValue: g.entryValue + ch.entry * ch.qty, exitValue: g.exitValue + ch.exit * ch.qty, refs: [...g.refs, ...ch.refs] });
  }
  const trips = [...groups.values()].map((g) => ({
    instrument: g.symbol, side: g.side, qty: g.qty, entry: round2(g.entryValue / g.qty), exit: round2(g.exitValue / g.qty),
    date: g.date, ref: hash([...new Set(g.refs)].sort().join('|')),
  }));
  const open = [...queues].flatMap(([symbol, queue]) => ['buy', 'sell']
    .map((side) => ({ instrument: symbol, side, qty: queue.filter((l) => l.side === side).reduce((sum, l) => sum + l.qty, 0) }))
    .filter((o) => o.qty > 0));
  return { trips, open };
}

export const toJournal = (trip) => ({
  date: trip.date, instrument: trip.instrument.slice(0, 200), side: trip.side, qty: String(trip.qty),
  entry: trip.entry.toFixed(2), exit: trip.exit.toFixed(2), charges: '', note: `Imported ${trip.ref}`,
});

// Trips whose reference is not already in a journal note, so importing the same file twice adds nothing.
export const newTrips = (trips, journal) => trips.filter((t) => !journal.some((r) => !r.deleted && r.note.includes(t.ref)));

export default { id: 'import', title: 'Import trades', summary: () => 'From a broker file' };
