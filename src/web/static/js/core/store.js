// Tiny IndexedDB tables for things localStorage cannot hold (blobs)
const DB_NAME = 'studio';
const DB_VERSION = 3;
const TABLES = ['banners', 'editor', 'letters', 'templates'];

let opened;

function open() {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      TABLES.filter((name) => !db.objectStoreNames.contains(name))
        .forEach((name) => db.createObjectStore(name, { keyPath: 'id' }));
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opened;
}

function tableOf(name) {
  const run = async (mode, action) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode);
      const request = action(tx.objectStore(name));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
    });
  };
  return {
    all: () => run('readonly', (table) => table.getAll()),
    put: (entry) => run('readwrite', (table) => table.put(entry)),
    remove: (id) => run('readwrite', (table) => table.delete(id)),
  };
}

export const store = tableOf('banners');
export const editorStore = tableOf('editor');
export const lettersStore = tableOf('letters');
export const templatesStore = tableOf('templates');
