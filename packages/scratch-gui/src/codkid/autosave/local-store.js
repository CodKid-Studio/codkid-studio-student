/**
 * Where auto-save keeps the newest copy of a child's work on this iPad (S-07: "never lose work").
 *
 * One record per student + material (key `<studentId>:<materialId>`):
 *   {key, studentId, materialId, project: ArrayBuffer, thumbnail: ?ArrayBuffer, step: ?object,
 *    localSavedAt: number (ms), uploaded: boolean, serverSavedAt: ?string}
 *
 * Bytes are kept as ArrayBuffer (not Blob): older iPad Safari versions had trouble with Blobs in
 * IndexedDB. Every store has the same Promise API, so tests use the memory store.
 */

const DB_NAME = 'codkid-student';
const DB_VERSION = 1;
const STORE = 'saves';

const recordKey = (studentId, materialId) => `${studentId}:${materialId}`;

/**
 * A store in memory (tests; fallback when IndexedDB is not available, e.g. some private modes).
 * @returns {{get: function, put: function, remove: function, kind: string}} the store.
 */
const createMemoryStore = () => {
    const records = {};
    return {
        kind: 'memory',
        get: key => Promise.resolve(Object.prototype.hasOwnProperty.call(records, key) ? records[key] : null),
        put: record => {
            records[record.key] = record;
            return Promise.resolve(record);
        },
        remove: key => {
            delete records[key];
            return Promise.resolve();
        }
    };
};

const promisify = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

/**
 * A store in IndexedDB. Falls back to memory when IndexedDB cannot be opened.
 * @param {IDBFactory} [idb] - defaults to window.indexedDB.
 * @returns {{get: function, put: function, remove: function, kind: string}} the store.
 */
const createIndexedDbStore = idb => {
    const factory = idb || (typeof window === 'object' ? window.indexedDB : null);
    let fallback = null;
    const open = new Promise((resolve, reject) => {
        if (!factory) {
            reject(new Error('no IndexedDB'));
            return;
        }
        let request;
        try {
            request = factory.open(DB_NAME, DB_VERSION);
        } catch (error) {
            reject(error);
            return;
        }
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE)) {
                request.result.createObjectStore(STORE, {keyPath: 'key'});
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('IndexedDB blocked'));
    }).catch(() => {
        fallback = createMemoryStore();
        return null;
    });

    const run = (mode, action) => open.then(db => {
        if (!db) return action(null);
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, mode);
            const result = promisify(action(tx.objectStore(STORE)));
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
        });
    });

    return {
        get kind () {
            return fallback ? 'memory' : 'indexeddb';
        },
        get: key => run('readonly', store => (store ? store.get(key) : null))
            .then(value => (fallback ? fallback.get(key) : (value || null))),
        put: record => run('readwrite', store => (store ? store.put(record) : null))
            .then(() => (fallback ? fallback.put(record) : record)),
        remove: key => run('readwrite', store => (store ? store.delete(key) : null))
            .then(() => (fallback ? fallback.remove(key) : null))
    };
};

export {DB_NAME, STORE, createIndexedDbStore, createMemoryStore, recordKey};
