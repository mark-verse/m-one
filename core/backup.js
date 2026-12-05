// One backup file for all tools, optionally locked with a passphrase.
const APP = 'm-one';
const FORMAT = 1;
const MAX_CHARS = 5_000_000;
const ROUNDS = 310000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const WARN_AFTER_DAYS = 7;
const DAY_MS = 86400000;
const BEFORE = 'beforeRestore';

export async function makeBackup(store, tools, now) {
  const entries = await Promise.all(tools.map(async (tool) => (
    [tool.id, { version: tool.version, records: await store.all(tool) }])));
  return JSON.stringify({ app: APP, format: FORMAT, createdAt: now.toISOString(), tools: Object.fromEntries(entries) });
}

function readJson(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`This file is not a backup (${err.message}).`);
  }
}

function readTool(tool, part) {
  if (!part || !Array.isArray(part.records) || !Number.isInteger(part.version)) throw new Error(`The ${tool.id} data is damaged.`);
  if (part.version > tool.version) throw new Error('This backup is from a newer version of M_One. Update the app first.');
  const records = part.version < tool.version ? tool.migrate(part.records, part.version) : part.records;
  if (!records.every(tool.validate)) throw new Error(`The ${tool.id} data is damaged.`);
  return records;
}

// Returns {toolId: records} for the tools this app knows. Throws on anything suspect.
export function parseBackup(text, tools) {
  if (text.length > MAX_CHARS) throw new Error('This file is too large to be a backup.');
  const data = readJson(text);
  if (data?.app !== APP || data.format !== FORMAT || !data.tools) throw new Error('This file is not a backup of M_One.');
  return Object.fromEntries(tools.filter((tool) => tool.id in data.tools)
    .map((tool) => [tool.id, readTool(tool, data.tools[tool.id])]));
}

// which: 'all' or one tool id. A copy of the current data is kept first.
export async function restore(store, tools, parsed, which, now) {
  const chosen = tools.filter((tool) => tool.id in parsed && (which === 'all' || which === tool.id));
  if (!chosen.length) throw new Error('The file has nothing for that tool.');
  await store.setMeta(BEFORE, await makeBackup(store, tools, now));
  await store.replace(chosen.map((tool) => [tool, parsed[tool.id]]));
}

export async function undoRestore(store, tools) {
  const copy = await store.getMeta(BEFORE);
  if (!copy) throw new Error('There is no restore to undo.');
  const parsed = parseBackup(copy, tools);
  await store.replace(tools.filter((tool) => tool.id in parsed).map((tool) => [tool, parsed[tool.id]]));
}

const toBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function keyFrom(passphrase, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, raw,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function lock(text, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(passphrase, salt), new TextEncoder().encode(text));
  return JSON.stringify({ app: APP, locked: true, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)) });
}

export const isLocked = (text) => text.startsWith(`{"app":"${APP}","locked":true,`);

export async function unlock(text, passphrase) {
  const box = readJson(text);
  try {
    const key = await keyFrom(passphrase, fromBase64(box.salt));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(box.iv) }, key, fromBase64(box.data));
    return new TextDecoder().decode(plain);
  } catch (err) {
    throw new Error('Wrong passphrase, or the file is damaged.', { cause: err });
  }
}

export function backupAge(lastIso, itemCount, now) {
  if (!itemCount) return '';
  if (!lastIso) return 'No backup yet. Your data is only on this phone.';
  const days = Math.floor((now.getTime() - Date.parse(lastIso)) / DAY_MS);
  return days > WARN_AFTER_DAYS ? `Last backup ${days} days ago.` : '';
}
