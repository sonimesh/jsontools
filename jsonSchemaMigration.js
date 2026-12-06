document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jsm-input');
    const fromSelect = document.getElementById('jsm-from');
    const toSelect = document.getElementById('jsm-to');
    const output = document.getElementById('jsm-output');
    const statusEl = document.getElementById('jsm-status');
    const migrateBtn = document.getElementById('btn-jsm-migrate');
    const clearBtn = document.getElementById('btn-jsm-clear');
    if (!input || !fromSelect || !toSelect || !output || !statusEl || !migrateBtn) return;

    const ORDER = ['draft-04', 'draft-07', '2020-12'];

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function clone(v) { return JSON.parse(JSON.stringify(v)); }

    function toDraft07(schema, log) {
        let idCount = 0;
        let exclCount = 0;
        (function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach(walk); return; }
            if (typeof node.id === 'string' && !node.$id) {
                node.$id = node.id;
                delete node.id;
                idCount++;
            }
            if (node.exclusiveMinimum === true && typeof node.minimum === 'number') {
                node.exclusiveMinimum = node.minimum;
                delete node.minimum;
                exclCount++;
            } else if (node.exclusiveMinimum === false) {
                delete node.exclusiveMinimum;
                exclCount++;
            }
            if (node.exclusiveMaximum === true && typeof node.maximum === 'number') {
                node.exclusiveMaximum = node.maximum;
                delete node.maximum;
                exclCount++;
            } else if (node.exclusiveMaximum === false) {
                delete node.exclusiveMaximum;
                exclCount++;
            }
            Object.keys(node).forEach((key) => walk(node[key]));
        })(schema);
        if (idCount) log.push('draft-04 → draft-07: converted ' + idCount + ' "id" to "$id"');
        if (exclCount) log.push('draft-04 → draft-07: converted boolean exclusiveMinimum/Maximum to numeric (' + exclCount + ')');
        if (!idCount && !exclCount) log.push('draft-04 → draft-07: no draft-04 specific constructs found');
        return schema;
    }

    function fromDraft07(schema, log) {
        let idCount = 0;
        let exclCount = 0;
        (function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach(walk); return; }
            if (typeof node.id === 'string' && !node.$id) {
                node.$id = node.id;
                delete node.id;
                idCount++;
            }
            if (typeof node.exclusiveMinimum === 'number' && !('minimum' in node)) {
                node.minimum = node.exclusiveMinimum;
                node.exclusiveMinimum = true;
                exclCount++;
            }
            if (typeof node.exclusiveMaximum === 'number' && !('maximum' in node)) {
                node.maximum = node.exclusiveMaximum;
                node.exclusiveMaximum = true;
                exclCount++;
            }
            Object.keys(node).forEach((key) => walk(node[key]));
        })(schema);
        if (idCount) log.push('draft-07 → draft-04: converted ' + idCount + ' "$id" to "id"');
        if (exclCount) log.push('draft-07 → draft-04: converted numeric exclusive bounds to boolean form (' + exclCount + ')');
        if (!idCount && !exclCount) log.push('draft-07 → draft-04: no draft-07 specific constructs found');
        return schema;
    }

    function to2020(schema, log) {
        let defs = 0;
        let deps = 0;
        let items = 0;
        (function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach(walk); return; }

            if (node.definitions && !node.$defs) {
                node.$defs = node.definitions;
                delete node.definitions;
                defs++;
            }

            if (node.dependencies) {
                const required = {};
                const schemas = {};
                Object.keys(node.dependencies).forEach((key) => {
                    if (Array.isArray(node.dependencies[key])) required[key] = node.dependencies[key];
                    else schemas[key] = node.dependencies[key];
                });
                delete node.dependencies;
                if (Object.keys(required).length) node.dependentRequired = required;
                if (Object.keys(schemas).length) node.dependentSchemas = schemas;
                deps++;
            }

            if (Array.isArray(node.items)) {
                const list = node.items;
                node.prefixItems = list.slice(0, list.length - 1);
                node.items = list[list.length - 1];
                if ('additionalItems' in node) {
                    if (node.additionalItems !== undefined) node.items = node.additionalItems;
                    delete node.additionalItems;
                }
                items++;
            }

            Object.keys(node).forEach((key) => walk(node[key]));
        })(schema);
        if (defs) log.push('draft-07 → 2020-12: renamed ' + defs + ' "definitions" to "$defs"');
        if (deps) log.push('draft-07 → 2020-12: split ' + deps + ' "dependencies" into dependentRequired/dependentSchemas');
        if (items) log.push('draft-07 → 2020-12: converted ' + items + ' tuple "items" to prefixItems + items');
        if (!defs && !deps && !items) log.push('draft-07 → 2020-12: no draft-07 specific constructs found');
        return schema;
    }

    function from2020(schema, log) {
        let defs = 0;
        let deps = 0;
        let items = 0;
        (function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach(walk); return; }

            if (node.$defs && !node.definitions) {
                node.definitions = node.$defs;
                delete node.$defs;
                defs++;
            }

            if (node.dependentRequired || node.dependentSchemas) {
                const merged = {};
                Object.keys(node.dependentRequired || {}).forEach((key) => { merged[key] = node.dependentRequired[key]; });
                Object.keys(node.dependentSchemas || {}).forEach((key) => { merged[key] = node.dependentSchemas[key]; });
                delete node.dependentRequired;
                delete node.dependentSchemas;
                node.dependencies = merged;
                deps++;
            }

            if (Array.isArray(node.prefixItems)) {
                const list = node.prefixItems.slice();
                if ('items' in node) list.push(node.items);
                node.items = list;
                delete node.prefixItems;
                items++;
            }

            Object.keys(node).forEach((key) => walk(node[key]));
        })(schema);
        if (defs) log.push('2020-12 → draft-07: renamed ' + defs + ' "$defs" to "definitions"');
        if (deps) log.push('2020-12 → draft-07: merged ' + deps + ' dependentRequired/dependentSchemas into "dependencies"');
        if (items) log.push('2020-12 → draft-07: converted prefixItems + items back to tuple "items" (' + items + ')');
        if (!defs && !deps && !items) log.push('2020-12 → draft-07: no 2020-12 specific constructs found');
        return schema;
    }

    function migrate() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const from = fromSelect.value;
        const to = toSelect.value;
        if (from === to) {
            output.innerHTML = '<p class="table-empty">Choose a different target draft.</p>';
            setStatus('Same draft', 'invalid');
            return;
        }

        const startIndex = ORDER.indexOf(from);
        const endIndex = ORDER.indexOf(to);
        const log = [];
        let schema = clone(parsed.value);

        if (startIndex < endIndex) {
            for (let i = startIndex; i < endIndex; i++) {
                if (ORDER[i] === 'draft-04') schema = toDraft07(schema, log);
                else if (ORDER[i] === 'draft-07') schema = to2020(schema, log);
            }
        } else {
            for (let i = startIndex; i > endIndex; i--) {
                if (ORDER[i] === 'draft-07') schema = fromDraft07(schema, log);
                else if (ORDER[i] === '2020-12') schema = from2020(schema, log);
            }
        }

        let html = '<p class="field-label" style="margin:0 0 6px">Migrated schema (' + escapeHtml(to) + ')</p>' +
            '<pre class="code-viewer" style="max-height:420px">' + escapeHtml(JSON.stringify(schema, null, 2)) + '</pre>';

        html += '<p class="field-label" style="margin:14px 0 6px">Change log</p><ul class="result-list">';
        log.forEach((entry) => {
            html += '<li class="result-item"><div class="result-detail">' + escapeHtml(entry) + '</div></li>';
        });
        html += '</ul>';

        output.innerHTML = html;
        setStatus(log.length + ' change group' + (log.length === 1 ? '' : 's'), 'valid');
    }

    migrateBtn.addEventListener('click', migrate);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Migrate a schema between drafts.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            migrate();
        }
    });
});
