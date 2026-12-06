document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jrr-input');
    const registryInput = document.getElementById('jrr-registry');
    const baseInput = document.getElementById('jrr-base');
    const output = document.getElementById('jrr-output');
    const statusEl = document.getElementById('jrr-status');
    const resolveBtn = document.getElementById('btn-jrr-resolve');
    const inlineBtn = document.getElementById('btn-jrr-inline');
    const clearBtn = document.getElementById('btn-jrr-clear');
    if (!input || !registryInput || !output || !statusEl || !resolveBtn) return;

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

    function loadRegistry() {
        const text = registryInput.value.trim();
        if (!text) return { map: {}, error: null };
        const parsed = JSONCore.parseJson(text);
        if (parsed.error) return { map: {}, error: parsed.error };
        const map = {};
        const value = parsed.value;
        if (Array.isArray(value)) {
            value.forEach((entry) => {
                if (entry && typeof entry === 'object' && entry.id !== undefined) map[String(entry.id)] = entry.schema;
            });
        } else if (value && typeof value === 'object') {
            Object.keys(value).forEach((key) => { map[key] = value[key]; });
        }
        return { map: map, error: null };
    }

    function splitRef(ref) {
        const hash = ref.indexOf('#');
        if (hash === -1) return { uri: ref, pointer: '' };
        return { uri: ref.slice(0, hash), pointer: ref.slice(hash + 1) };
    }

    function collectRefs(doc) {
        const found = [];
        (function walk(node, path) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach((v, i) => walk(v, path + '/' + i)); return; }
            Object.keys(node).forEach((key) => {
                const child = path + '/' + JSONCore.escapeToken(key);
                if (key === '$ref' && typeof node[key] === 'string') {
                    found.push({ path: child, ref: node[key] });
                } else {
                    walk(node[key], child);
                }
            });
        })(doc, '');
        return found;
    }

    function resolveOne(ref, doc, registry, baseUri) {
        const parts = splitRef(ref);
        const pointer = parts.pointer ? (parts.pointer.charAt(0) === '/' ? parts.pointer : '/' + parts.pointer) : '/';

        if (!parts.uri) {
            const res = JSONCore.resolvePointer(doc, pointer);
            return { ok: res.found, target: res.value, error: res.error || null, kind: 'local' };
        }

        let key = parts.uri;
        if (baseUri && key.indexOf('://') === -1) {
            key = baseUri.replace(/\/$/, '') + '/' + key.replace(/^\.\//, '');
        }

        const candidates = [key, key.replace(/\/$/, ''), key.replace(/\/$/, '') + '/'];
        let source = null;
        let usedKey = null;
        for (let i = 0; i < candidates.length; i++) {
            if (Object.prototype.hasOwnProperty.call(registry.map, candidates[i])) {
                source = registry.map[candidates[i]];
                usedKey = candidates[i];
                break;
            }
        }

        if (source === null) {
            const external = /^[a-z][a-z0-9+.-]*:\/\//i.test(parts.uri);
            return {
                ok: false,
                target: undefined,
                kind: external ? 'external' : 'missing',
                error: external ? 'external URL not fetched (offline)' : 'document "' + key + '" not in registry'
            };
        }

        const res = JSONCore.resolvePointer(source, pointer);
        return {
            ok: res.found,
            target: res.value,
            error: res.error || null,
            kind: 'registry',
            usedKey: usedKey
        };
    }

    function render(mode) {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }
        const registry = loadRegistry();
        if (registry.error) {
            output.innerHTML = '<p class="table-empty">Registry is invalid: ' + escapeHtml(registry.error) + '</p>';
            setStatus('Invalid registry', 'invalid');
            return;
        }

        const refs = collectRefs(parsed.value);
        const baseUri = baseInput.value.trim();

        if (!refs.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">No $ref found</div>' +
                '<div class="result-detail">This document contains no references to resolve.</div></div></div>';
            setStatus('No $ref', 'valid');
            return;
        }

        const results = refs.map((r) => Object.assign({}, r, resolveOne(r.ref, parsed.value, registry, baseUri)));
        const ok = results.filter((r) => r.ok).length;
        const bad = results.length - ok;

        if (mode === 'inline') {
            const inlined = inlineRefs(parsed.value, registry, baseUri);
            if (inlined.error) {
                output.innerHTML = '<p class="table-empty">' + escapeHtml(inlined.error) + '</p>';
                setStatus('Inline failed', 'invalid');
                return;
            }
            let html = '<div class="stats-grid">' +
                '<div class="stat-card"><div class="stat-value">' + ok + '</div><div class="stat-label">Resolved</div></div>' +
                '<div class="stat-card"><div class="stat-value">' + bad + '</div><div class="stat-label">Unresolved</div></div>' +
                '</div>';
            html += '<p class="field-label" style="margin:14px 0 6px">Inlined document</p>' +
                '<pre class="code-viewer" style="max-height:460px">' +
                escapeHtml(JSON.stringify(inlined.value, null, 2)) + '</pre>';
            output.innerHTML = html;
            setStatus(ok + ' resolved · ' + bad + ' unresolved', bad ? 'repaired' : 'valid');
            return;
        }

        let html = '<div class="stats-grid">' +
            '<div class="stat-card"><div class="stat-value">' + refs.length + '</div><div class="stat-label">References</div></div>' +
            '<div class="stat-card"><div class="stat-value">' + ok + '</div><div class="stat-label">Resolved</div></div>' +
            '<div class="stat-card"><div class="stat-value">' + bad + '</div><div class="stat-label">Unresolved</div></div>' +
            '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Location</th><th>$ref</th><th>Kind</th><th>Status</th></tr></thead><tbody>';
        results.forEach((r) => {
            html += '<tr><td class="mono wrap">' + escapeHtml(r.path) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(r.ref) + '</td>' +
                '<td class="mono">' + escapeHtml(r.kind) + '</td>' +
                '<td class="wrap">' + (r.ok
                    ? escapeHtml(JSONCore.getType(r.target))
                    : escapeHtml(r.error || 'unresolved')) + '</td></tr>';
        });
        html += '</tbody></table>';

        output.innerHTML = html;
        setStatus(ok + ' resolved · ' + bad + ' unresolved', bad ? (ok ? 'repaired' : 'invalid') : 'valid');
    }

    function inlineRefs(doc, registry, baseUri) {
        const seen = [];
        function walk(node, stack) {
            if (!node || typeof node !== 'object') return node;
            if (Array.isArray(node)) return node.map((v) => walk(v, stack));
            if (typeof node.$ref === 'string') {
                const key = node.$ref;
                if (stack.indexOf(key) !== -1) {
                    return { $circular: true, $ref: key };
                }
                const res = resolveOne(key, doc, registry, baseUri);
                if (!res.ok) return { $unresolved: true, $ref: key, error: res.error };
                return walk(res.target, stack.concat(key));
            }
            const out = {};
            Object.keys(node).forEach((k) => { out[k] = walk(node[k], stack); });
            return out;
        }
        try {
            return { value: walk(doc, []) };
        } catch (err) {
            return { error: err.message };
        }
    }

    resolveBtn.addEventListener('click', () => render('table'));
    if (inlineBtn) inlineBtn.addEventListener('click', () => render('inline'));

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            registryInput.value = '';
            baseInput.value = '';
            output.innerHTML = '<p class="table-empty">Resolve $ref links against a local registry.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    [input, registryInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                render('table');
            }
        });
    });
});
