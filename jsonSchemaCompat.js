document.addEventListener('DOMContentLoaded', () => {
    const baseInput = document.getElementById('jsc-base');
    const revisedInput = document.getElementById('jsc-revised');
    const draftSelect = document.getElementById('jsc-draft');
    const output = document.getElementById('jsc-output');
    const statusEl = document.getElementById('jsc-status');
    const checkBtn = document.getElementById('btn-jsc-check');
    const clearBtn = document.getElementById('btn-jsc-clear');
    if (!baseInput || !revisedInput || !draftSelect || !output || !statusEl || !checkBtn) return;

    const DRAFT_KEYWORDS = {
        'draft-04': ['id', 'type', 'properties', 'items', 'required', 'minimum', 'maximum',
            'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern', 'enum',
            'const', 'allOf', 'anyOf', 'oneOf', 'not', 'dependencies', 'definitions', '$ref',
            'additionalProperties', 'additionalItems', 'default', 'format'],
        'draft-07': ['$id', 'type', 'properties', 'items', 'required', 'minimum', 'maximum',
            'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern', 'enum',
            'const', 'allOf', 'anyOf', 'oneOf', 'not', 'dependencies', 'definitions', '$ref',
            'additionalProperties', 'additionalItems', 'default', 'format', '$comment', 'if',
            'then', 'else', 'contentMediaType', 'contentEncoding'],
        '2020-12': ['$id', '$schema', '$ref', '$defs', '$anchor', '$dynamicRef', 'type', 'properties',
            'prefixItems', 'items', 'required', 'minimum', 'maximum', 'exclusiveMinimum',
            'exclusiveMaximum', 'minLength', 'maxLength', 'pattern', 'enum', 'const', 'allOf',
            'anyOf', 'oneOf', 'not', 'dependentRequired', 'dependentSchemas', 'additionalProperties',
            'default', 'format', 'if', 'then', 'else', 'unevaluatedProperties', 'unevaluatedItems',
            'minContains', 'maxContains', 'contains', 'minProperties', 'maxProperties', 'title',
            'description', 'deprecated', 'readOnly', 'writeOnly']
    };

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

    function num(v) { return typeof v === 'number' ? v : null; }

    function compareSchemas(base, revised, path, findings) {
        if (!base || typeof base !== 'object' || Array.isArray(base)) return;
        if (!revised || typeof revised !== 'object' || Array.isArray(revised)) return;

        const keys = Object.keys(base).concat(Object.keys(revised).filter((k) => !(k in base)));

        keys.forEach((key) => {
            const loc = (path || '') + '/' + key;
            const inBase = key in base;
            const inRevised = key in revised;
            const bv = base[key];
            const rv = revised[key];

            if (!inBase) {
                if (key === 'required' && Array.isArray(rv)) {
                    rv.forEach((r) => findings.push({ level: 'breaking', path: loc, message: 'required "' + r + '" added' }));
                } else if (key === 'const' || key === 'enum') {
                    findings.push({ level: 'breaking', path: loc, message: key + ' constraint added' });
                } else if (key === 'pattern') {
                    findings.push({ level: 'breaking', path: loc, message: 'pattern added' });
                } else {
                    findings.push({ level: 'info', path: loc, message: 'keyword added' });
                }
                return;
            }
            if (!inRevised) {
                if (key === 'required') findings.push({ level: 'info', path: loc, message: 'required removed (relaxing)' });
                else if (key === 'pattern' || key === 'const' || key === 'enum') findings.push({ level: 'info', path: loc, message: 'constraint removed (relaxing)' });
                else if (key === 'properties') findings.push({ level: 'warning', path: loc, message: 'properties dropped' });
                else findings.push({ level: 'info', path: loc, message: 'keyword removed' });
                return;
            }

            if (key === 'required' && Array.isArray(bv) && Array.isArray(rv)) {
                rv.filter((r) => bv.indexOf(r) === -1).forEach((r) => {
                    findings.push({ level: 'breaking', path: loc, message: 'required "' + r + '" added' });
                });
                return;
            }
            if (key === 'type') {
                const b = Array.isArray(bv) ? bv : [bv];
                const r = Array.isArray(rv) ? rv : [rv];
                const added = b.filter((t) => r.indexOf(t) === -1);
                if (added.length) findings.push({ level: 'breaking', path: loc, message: 'type narrowed, dropped ' + added.join(', ') });
                else if (r.length > b.length) findings.push({ level: 'info', path: loc, message: 'type widened' });
                return;
            }
            if (key === 'enum' && Array.isArray(bv) && Array.isArray(rv)) {
                const dropped = bv.filter((v) => !rv.some((x) => JSON.stringify(x) === JSON.stringify(v)));
                if (dropped.length) findings.push({ level: 'breaking', path: loc, message: 'enum values dropped: ' + JSONCore.clip(dropped) });
                return;
            }
            if (['minimum', 'exclusiveMinimum', 'minLength', 'minItems', 'minProperties', 'minContains'].indexOf(key) !== -1) {
                const b = num(bv); const r = num(rv);
                if (b !== null && r !== null && r > b) findings.push({ level: 'breaking', path: loc, message: key + ' raised ' + b + ' → ' + r });
                else if (b !== null && r !== null && r < b) findings.push({ level: 'info', path: loc, message: key + ' lowered (relaxing)' });
                return;
            }
            if (['maximum', 'exclusiveMaximum', 'maxLength', 'maxItems', 'maxProperties', 'maxContains'].indexOf(key) !== -1) {
                const b = num(bv); const r = num(rv);
                if (b !== null && r !== null && r < b) findings.push({ level: 'breaking', path: loc, message: key + ' lowered ' + b + ' → ' + r });
                else if (b !== null && r !== null && r > b) findings.push({ level: 'info', path: loc, message: key + ' raised (relaxing)' });
                return;
            }
            if (key === 'additionalProperties' || key === 'additionalItems') {
                if ((bv === true || bv === undefined) && rv === false) {
                    findings.push({ level: 'warning', path: loc, message: 'now disallowed' });
                } else if (bv === false && rv !== false) {
                    findings.push({ level: 'info', path: loc, message: 'now allowed (relaxing)' });
                }
                return;
            }
            if (key === '$ref') {
                if (JSON.stringify(bv) !== JSON.stringify(rv)) findings.push({ level: 'breaking', path: loc, message: 'reference changed' });
                return;
            }
            if (key === 'const') {
                if (JSON.stringify(bv) !== JSON.stringify(rv)) findings.push({ level: 'breaking', path: loc, message: 'const changed' });
                return;
            }
            if (key === 'properties' || key === 'definitions' || key === '$defs') {
                Object.keys(bv || {}).forEach((prop) => {
                    if (!(prop in (rv || {}))) findings.push({ level: 'info', path: loc + '/' + prop, message: 'entry removed' });
                });
                Object.keys(rv || {}).forEach((prop) => {
                    if (!(prop in (bv || {}))) findings.push({ level: 'info', path: loc + '/' + prop, message: 'entry added' });
                });
                Object.keys(bv || {}).forEach((prop) => {
                    if (prop in (rv || {})) compareSchemas(bv[prop], rv[prop], loc + '/' + prop, findings);
                });
                return;
            }
            if (Array.isArray(bv) && Array.isArray(rv)) {
                for (let i = 0; i < Math.min(bv.length, rv.length); i++) compareSchemas(bv[i], rv[i], loc + '/' + i, findings);
                return;
            }
            if (bv && rv && typeof bv === 'object' && typeof rv === 'object') {
                compareSchemas(bv, rv, loc, findings);
            }
        });
    }

    const MAP_KEYWORDS = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas', 'dependencies', 'dependentRequired'];
    const DATA_KEYWORDS = ['default', 'examples', 'const', 'enum'];

    function unknownKeywords(schema, draft) {
        const known = DRAFT_KEYWORDS[draft] || [];
        const found = [];
        (function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) { node.forEach(walk); return; }
            Object.keys(node).forEach((key) => {
                if (key.charAt(0) !== '$' && known.indexOf(key) === -1 && found.indexOf(key) === -1) found.push(key);
                if (DATA_KEYWORDS.indexOf(key) !== -1) return;
                if (MAP_KEYWORDS.indexOf(key) !== -1) {
                    const map = node[key];
                    if (map && typeof map === 'object' && !Array.isArray(map)) {
                        Object.keys(map).forEach((k) => walk(map[k]));
                    }
                    return;
                }
                walk(node[key]);
            });
        })(schema);
        return found;
    }

    function check() {
        const base = JSONCore.parseJson(baseInput.value);
        if (base.error) {
            output.innerHTML = '<p class="table-empty">Base schema is invalid: ' + escapeHtml(base.error) + '</p>';
            setStatus('Invalid base schema', 'invalid');
            return;
        }
        const revised = JSONCore.parseJson(revisedInput.value);
        if (revised.error) {
            output.innerHTML = '<p class="table-empty">Revised schema is invalid: ' + escapeHtml(revised.error) + '</p>';
            setStatus('Invalid revised schema', 'invalid');
            return;
        }

        const findings = [];
        compareSchemas(base.value, revised.value, '', findings);

        const breaking = findings.filter((f) => f.level === 'breaking');
        const warnings = findings.filter((f) => f.level === 'warning');
        const infos = findings.filter((f) => f.level === 'info');

        const unknown = unknownKeywords(revised.value, draftSelect.value);

        let html = '<div class="stats-grid">' +
            '<div class="stat-card"><div class="stat-value">' + breaking.length + '</div><div class="stat-label">Breaking</div></div>' +
            '<div class="stat-card"><div class="stat-value">' + warnings.length + '</div><div class="stat-label">Warnings</div></div>' +
            '<div class="stat-card"><div class="stat-value">' + infos.length + '</div><div class="stat-label">Info</div></div>' +
            '</div>';

        if (!findings.length && !unknown.length) {
            html += '<div class="result-list" style="margin-top:12px"><div class="result-item is-ok">' +
                '<div class="result-title">Compatible</div>' +
                '<div class="result-detail">No differences found between the two schemas.</div></div></div>';
        }

        if (findings.length) {
            const order = { breaking: 0, warning: 1, info: 2 };
            findings.sort((a, b) => order[a.level] - order[b.level]);
            html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
                '<th>Level</th><th>Location</th><th>Finding</th></tr></thead><tbody>';
            findings.slice(0, 500).forEach((f) => {
                html += '<tr><td class="mono">' + escapeHtml(f.level) + '</td>' +
                    '<td class="mono wrap">' + escapeHtml(f.path || '/') + '</td>' +
                    '<td class="wrap">' + escapeHtml(f.message) + '</td></tr>';
            });
            html += '</tbody></table>';
        }

        if (unknown.length) {
            html += '<p class="field-label" style="margin:14px 0 6px">Unknown to ' + escapeHtml(draftSelect.value) + '</p>' +
                '<p class="notice">' + escapeHtml(unknown.join(', ')) + '</p>';
        }

        output.innerHTML = html;
        setStatus(breaking.length + ' breaking · ' + warnings.length + ' warning',
            breaking.length ? 'invalid' : (warnings.length ? 'repaired' : 'valid'));
    }

    checkBtn.addEventListener('click', check);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            baseInput.value = '';
            revisedInput.value = '';
            output.innerHTML = '<p class="table-empty">Compare two schemas for compatibility.</p>';
            setStatus('Awaiting Input', '');
            baseInput.focus();
        });
    }

    [baseInput, revisedInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                check();
            }
        });
    });
});
