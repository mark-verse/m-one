// The "Backup" screen: save, restore, undo, and whether the phone promises to keep the data.
import { isLocked, lock, makeBackup, parseBackup, restore, undoRestore, unlock } from './core/backup.js';
import { dayOf } from './core/records.js';
import { attempt, button, el, field, say } from './ui.js';

const MAX_FILE_BYTES = 8_000_000;
const MIN_PASSPHRASE = 8;

// Android's share menu can send the file straight to Drive; otherwise it is downloaded.
async function deliver(text) {
  const file = new File([text], `m-one-${dayOf(new Date())}.json`, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const link = el('a', { href: URL.createObjectURL(file), download: file.name });
  link.click();
  URL.revokeObjectURL(link.href);
}

async function backUp({ store, tools }, passphrase) {
  if (passphrase && passphrase.length < MIN_PASSPHRASE) throw new Error(`Use at least ${MIN_PASSPHRASE} characters.`);
  const plain = await makeBackup(store, tools, new Date());
  await deliver(passphrase ? await lock(plain, passphrase) : plain);
  await store.setMeta('lastBackup', new Date().toISOString());
  say('Backup made. Check that the file reached where you sent it.');
}

async function restoreFile({ store, tools }, file, passphrase, which) {
  if (!file) throw new Error('Choose a backup file first.');
  if (file.size > MAX_FILE_BYTES) throw new Error('This file is too large to be a backup.');
  let text = await file.text();
  if (isLocked(text)) text = await unlock(text, passphrase);
  const parsed = parseBackup(text, tools);
  if (!confirm('Replace the data on this phone with the file? You can undo this once.')) return;
  await restore(store, tools, parsed, which, new Date());
  say('Restored.');
}

async function storageNote() {
  if (!navigator.storage?.persist) return 'This browser cannot promise to keep the data. Back up often.';
  const kept = await navigator.storage.persist();
  return kept ? 'The browser will not clear this data on its own.'
    : 'The browser may clear this data if space runs low. Installing the app and backing up helps.';
}

export async function mount(screen, context) {
  const secret = field('Passphrase (optional, 8 or more)', { type: 'password', autocomplete: 'off' });
  const file = el('input', { type: 'file', className: 'box', accept: '.json,text/plain', ariaLabel: 'Backup file' });
  const which = el('select', { className: 'box', ariaLabel: 'What to restore' },
    [new Option('Restore everything', 'all'), ...context.tools.map((t) => new Option(`Only ${t.title}`, t.id))]);
  screen.append(
    el('h2', { textContent: 'Back up' }), secret,
    el('p', {}, [el('small', { textContent: 'A forgotten passphrase cannot be recovered.' })]),
    button('Make backup', () => attempt(() => backUp(context, secret.value)), 'go'),
    el('h2', { textContent: 'Restore' }),
    el('div', { className: 'form' }, [file, which]),
    el('div', { className: 'row' }, [
      button('Restore this file', () => attempt(() => restoreFile(context, file.files[0], secret.value, which.value)), 'go'),
      button('Undo last restore', () => attempt(async () => {
        await undoRestore(context.store, context.tools);
        say('Undone.');
      })),
    ]),
    el('p', { className: 'panel', textContent: await storageNote() }),
  );
}
