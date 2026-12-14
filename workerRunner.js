/* WorkerRunner — offloads bcrypt, hashing, and large JSON work to a Web Worker
   when the browser supports it, with a main-thread fallback for jsdom, file://
   pages, and CSP-restricted hosts.

   Each task's worker script is composed at runtime: build.js copies the whole
   tree into dist/, so the engine sources (cryptoHash.js, bcryptEngine.js) are
   fetchable next to the bundle in every deployment mode. The per-task dispatch
   lives in `fnSource` (used by the worker) and `run` (used by the fallback);
   test-worker.js asserts the two stay in parity. */
(function (global) {
    'use strict';

    const ONMESSAGE = 'self.onmessage=function(e){var d=e.data;var m=d.msg;' +
        'try{Promise.resolve(task(m)).then(function(v){self.postMessage({id:d.id,ok:true,value:v});},' +
        'function(err){self.postMessage({id:d.id,ok:false,error:String((err&&err.message)||err)});});}' +
        'catch(err){self.postMessage({id:d.id,ok:false,error:String((err&&err.message)||err)});}};';

    const TASKS = {
        json: {
            sources: [],
            fnSource: 'function task(m){' +
                'if(m.op==="format"){return JSON.stringify(JSON.parse(m.text),null,m.space);}' +
                'if(m.op==="parse"){return JSON.parse(m.text);}' +
                'if(m.op==="stringify"){return JSON.stringify(m.value,null,m.space);}' +
                'throw new Error("Unknown json op");}',
            run: function (m) {
                if (m.op === 'format') return JSON.stringify(JSON.parse(m.text), null, m.space);
                if (m.op === 'parse') return JSON.parse(m.text);
                if (m.op === 'stringify') return JSON.stringify(m.value, null, m.space);
                throw new Error('Unknown json op');
            }
        },
        hash: {
            sources: ['cryptoHash.js'],
            fnSource: 'function task(m){var C=globalThis.CryptoHash;if(!C){throw new Error("CryptoHash unavailable");}' +
                'if(m.op==="crc32"){var n=C.crc32(m.bytes);return "0x"+n.toString(16).toUpperCase().padStart(8,"0")+"  ("+n+")";}' +
                'if(m.op==="hmac"){return C.bytesToHex(C.hmac(m.alg,m.key,m.bytes));}' +
                'if(m.op==="hash"){return C.bytesToHex(C.hash(m.alg,m.bytes));}' +
                'throw new Error("Unknown hash op");}',
            run: function (m) {
                const C = global.CryptoHash;
                if (!C) throw new Error('CryptoHash unavailable');
                if (m.op === 'crc32') {
                    const n = C.crc32(m.bytes);
                    return '0x' + n.toString(16).toUpperCase().padStart(8, '0') + '  (' + n + ')';
                }
                if (m.op === 'hmac') return C.bytesToHex(C.hmac(m.alg, m.key, m.bytes));
                if (m.op === 'hash') return C.bytesToHex(C.hash(m.alg, m.bytes));
                throw new Error('Unknown hash op');
            }
        },
        bcrypt: {
            sources: ['bcryptEngine.js'],
            fnSource: 'function task(m){var b=globalThis.bcrypt;if(!b){throw new Error("Bcrypt unavailable");}' +
                'if(m.op==="compare"){return b.compare(m.password,m.hash);}' +
                'if(m.op==="hash"){return b.hash(m.password,m.salt);}' +
                'throw new Error("Unknown bcrypt op");}',
            run: function (m) {
                const b = global.bcrypt;
                if (!b) throw new Error('Bcrypt unavailable');
                if (m.op === 'compare') return b.compare(m.password, m.hash);
                if (m.op === 'hash') return b.hash(m.password, m.salt);
                throw new Error('Unknown bcrypt op');
            }
        }
    };

    const workers = Object.create(null); // task -> Worker | null (null = disabled)
    const pending = new Map();           // id -> { task, resolve, reject }
    let nextId = 1;
    let workerFactory = null;            // test hook: (source) => Worker-like

    function fetchText(url) {
        if (typeof global.fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
        return global.fetch(url).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
            return res.text();
        });
    }

    function composeSource(task) {
        return task.fnSource + '\n' + ONMESSAGE;
    }

    function createBlobWorker(src) {
        if (typeof global.Worker !== 'function') throw new Error('Workers unavailable');
        if (typeof global.Blob !== 'function' || !global.URL || typeof global.URL.createObjectURL !== 'function') {
            throw new Error('Blob URLs unavailable');
        }
        const url = global.URL.createObjectURL(new global.Blob([src], { type: 'text/javascript' }));
        return new global.Worker(url);
    }

    function onWorkerDown(taskName) {
        return function () {
            workers[taskName] = null;
            pending.forEach(function (entry, id) {
                if (entry.task === taskName) {
                    pending.delete(id);
                    entry.reject(new Error('Worker failed'));
                }
            });
        };
    }

    function ensureWorker(name) {
        if (Object.prototype.hasOwnProperty.call(workers, name)) {
            return Promise.resolve(workers[name]);
        }
        const task = TASKS[name];
        if (!task) return Promise.reject(new Error('Unknown worker task: ' + name));
        if (typeof global.Worker !== 'function' && !workerFactory) {
            workers[name] = null;
            return Promise.resolve(null);
        }
        const load = task.sources.length
            ? Promise.all(task.sources.map(fetchText)).then(function (parts) {
                return parts.join('\n;\n') + '\n;\n' + composeSource(task);
            })
            : Promise.resolve(composeSource(task));
        return load.then(function (src) {
            try {
                const w = workerFactory ? workerFactory(src) : createBlobWorker(src);
                if (!w || typeof w.postMessage !== 'function') throw new Error('Invalid worker');
                w.onmessage = function (e) {
                    const msg = (e && e.data) || {};
                    const entry = pending.get(msg.id);
                    if (!entry) return;
                    pending.delete(msg.id);
                    if (msg.ok) entry.resolve(msg.value);
                    else entry.reject(new Error(msg.error || 'Worker error'));
                };
                w.onerror = onWorkerDown(name);
                w.onmessageerror = onWorkerDown(name);
                workers[name] = w;
                return w;
            } catch (err) {
                workers[name] = null;
                return null;
            }
        }, function () {
            workers[name] = null;
            return null;
        });
    }

    function run(name, msg) {
        const task = TASKS[name];
        if (!task) return Promise.reject(new Error('Unknown worker task: ' + name));
        return ensureWorker(name).then(function (w) {
            if (!w) return task.run(msg);
            const id = nextId++;
            return new Promise(function (resolve, reject) {
                pending.set(id, { task: name, resolve: resolve, reject: reject });
                try {
                    w.postMessage({ id: id, task: name, msg: msg });
                } catch (err) {
                    pending.delete(id);
                    reject(err);
                }
            });
        });
    }

    // Test hook: inject a Worker-like constructor that receives the composed
    // source string (jsdom has no Blob-backed Worker). Clears cached workers
    // so the next run re-attempts creation; pass null to restore the default.
    function setWorkerFactory(fn) {
        workerFactory = fn || null;
        Object.keys(workers).forEach(function (k) { delete workers[k]; });
    }

    global.WorkerRunner = {
        run: run,
        _setWorkerFactory: setWorkerFactory,
        _composeSource: function (name) {
            return TASKS[name] ? composeSource(TASKS[name]) : null;
        }
    };
})(typeof globalThis !== 'undefined' ? globalThis : this);
