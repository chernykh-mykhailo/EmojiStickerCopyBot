// A tiny IndexedDB table for things localStorage cannot hold (blobs)
const DB_NAME = 'studio';
const TABLE = 'banners';

let opened;

function open() {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opened;
}

async function run(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, mode);
    const request = action(tx.objectStore(TABLE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const store = {
  all: () => run('readonly', (table) => table.getAll()),
  put: (entry) => run('readwrite', (table) => table.put(entry)),
  remove: (id) => run('readwrite', (table) => table.delete(id)),
};
