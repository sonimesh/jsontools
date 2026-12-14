/* StateStore — small IndexedDB key/value persistence with a graceful no-op
   fallback (jsdom, private-mode browsers) so tools degrade silently.
   Backend is injectable for tests: _setBackend({ get, set, del }). */
(function (global) {
    'use strict';

    const DB_NAME = 'devtools-pro';
    const STORE = 'kv';
    let dbPromise = null;
    let backend = null;

    function openDb() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve, reject) {
            if (typeof global.indexedDB === 'undefined' || !global.indexedDB) {
                reject(new Error('IndexedDB unavailable'));
                return;
            }
            const req = global.indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
        });
        return dbPromise;
    }

    function get(key) {
        if (backend) return Promise.resolve(backend.get(key)).catch(function () { return null; });
        return openDb().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction(STORE, 'readonly');
                const req = tx.objectStore(STORE).get(key);
                req.onsuccess = function () { resolve(typeof req.result === 'undefined' ? null : req.result); };
                req.onerror = function () { reject(req.error); };
            });
        }).catch(function () { return null; });
    }

    function set(key, value) {
        if (backend) return Promise.resolve(backend.set(key, value)).catch(function () { return false; });
        return openDb().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction(STORE, 'readwrite');
                const req = tx.objectStore(STORE).put(value, key);
                req.onsuccess = function () { resolve(true); };
                req.onerror = function () { reject(req.error); };
            });
        }).catch(function () { return false; });
    }

    function del(key) {
        if (backend) return Promise.resolve(backend.del(key)).catch(function () { return false; });
        return openDb().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction(STORE, 'readwrite');
                const req = tx.objectStore(STORE).delete(key);
                req.onsuccess = function () { resolve(true); };
                req.onerror = function () { reject(req.error); };
            });
        }).catch(function () { return false; });
    }

    global.StateStore = {
        get: get,
        set: set,
        del: del,
        _setBackend: function (b) { backend = b || null; dbPromise = null; }
    };
})(typeof globalThis !== 'undefined' ? globalThis : this);
