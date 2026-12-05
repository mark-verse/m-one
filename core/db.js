// IndexedDB adapter for store.js.
const NAME = 'm-one';
const VERSION = 1;

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const finished = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error ?? new Error('The save was cancelled.'));
});

function open() {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('records', { keyPath: ['tool', 'id'] }).createIndex('tool', 'tool');
    request.result.createObjectStore('meta');
  };
  return done(request);
}

function replaceTool(table, tool, records) {
  const cursor = table.index('tool').openKeyCursor(IDBKeyRange.only(tool));
  cursor.onsuccess = () => {
    if (cursor.result) {
      table.delete(cursor.result.primaryKey);
      cursor.result.continue();
      return;
    }
    for (const record of records) table.put({ tool, id: record.id, record });
  };
}

export async function openAdapter() {
  const db = await open();
  const read = (name) => db.transaction(name).objectStore(name);
  const write = async (names, work) => {
    const tx = db.transaction(names, 'readwrite');
    work(tx);
    await finished(tx);
  };
  return {
    getAll: async (tool) => (await done(read('records').index('tool').getAll(tool))).map((row) => row.record),
    put: (tool, record) => write(['records'], (tx) => tx.objectStore('records').put({ tool, id: record.id, record })),
    replace: (sets, meta) => write(['records', 'meta'], (tx) => {
      for (const [tool, records] of Object.entries(sets)) replaceTool(tx.objectStore('records'), tool, records);
      for (const [key, value] of Object.entries(meta)) tx.objectStore('meta').put(value, key);
    }),
    getMeta: (key) => done(read('meta').get(key)),
    setMeta: (key, value) => write(['meta'], (tx) => tx.objectStore('meta').put(value, key)),
  };
}
