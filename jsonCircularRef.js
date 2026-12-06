document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jcr-input');
    const output = document.getElementById('jcr-output');
    const statusEl = document.getElementById('jcr-status');
    const scanBtn = document.getElementById('btn-jcr-scan');
    const clearBtn = document.getElementById('btn-jcr-clear');
    if (!input || !output || !statusEl || !scanBtn) return;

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

    function collectRefs(node, path, refs) {
        const t = JSONCore.getType(node);
        if (t === 'object') {
            if (typeof node.$ref === 'string') {
                refs.push({ path: path || '/', target: node.$ref });
            }
            Object.keys(node).forEach((key) => {
                collectRefs(node[key], (path || '') + '/' + JSONCore.escapeToken(key), refs);
            });
        } else if (t === 'array') {
            node.forEach((v, i) => collectRefs(v, (path || '') + '/' + i, refs));
        }
    }

    function scan() {
        const parsed = JSONCore.parseWithDuplicates(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const refs = [];
        collectRefs(parsed.value, '', refs);

        if (!refs.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">No $ref links found</div>' +
                '<div class="result-detail">Plain JSON cannot contain circular references — object graphs with cycles must be expressed with $ref pointers (JSON Schema / OpenAPI style).</div></div></div>';
            setStatus('No $ref links', 'valid');
            return;
        }

        const resolved = [];
        const unresolved = [];
        const cycles = [];

        refs.forEach((ref) => {
            if (ref.target.charAt(0) !== '#') {
                unresolved.push(ref);
                return;
            }
            const result = JSONCore.resolvePointer(parsed.value, ref.target);
            if (!result.found) {
                unresolved.push(Object.assign({ error: result.error }, ref));
                return;
            }
            resolved.push(ref);

            const chain = [];
            let target = ref.target;
            while (typeof target === 'string' && target.charAt(0) === '#') {
                if (chain.length > 200) break;
                if (chain.indexOf(target) !== -1) {
                    cycles.push({ path: ref.path, chain: chain.concat(target) });
                    break;
                }
                chain.push(target);
                const step = JSONCore.resolvePointer(parsed.value, target);
                if (!step.found) break;
                const nextRef = step.value && typeof step.value.$ref === 'string' ? step.value.$ref : null;
                if (!nextRef) break;
                target = nextRef;
            }
        });

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (cycles.length || unresolved.length ? 'is-warn' : 'is-ok') + '">' +
            '<div class="result-title">' + refs.length + ' $ref link' + (refs.length === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">' + resolved.length + ' resolvable · ' + unresolved.length +
            ' unresolved · ' + cycles.length + ' cyclic chain' + (cycles.length === 1 ? '' : 's') + '</div></div>';
        html += '</div>';

        if (unresolved.length) {
            html += '<p class="field-label" style="margin:14px 0 6px">Unresolved</p>';
            html += '<table class="data-table"><thead><tr><th>Location</th><th>$ref</th><th>Error</th></tr></thead><tbody>';
            unresolved.slice(0, 200).forEach((u) => {
                html += '<tr><td class="mono wrap">' + escapeHtml(u.path) + '</td>' +
                    '<td class="mono wrap">' + escapeHtml(u.target) + '</td>' +
                    '<td class="wrap">' + escapeHtml(u.error || 'external reference') + '</td></tr>';
            });
            html += '</tbody></table>';
        }

        if (cycles.length) {
            html += '<p class="field-label" style="margin:14px 0 6px">Cyclic chains</p>';
            html += '<table class="data-table"><thead><tr><th>Location</th><th>Chain</th></tr></thead><tbody>';
            cycles.slice(0, 200).forEach((c) => {
                html += '<tr><td class="mono wrap">' + escapeHtml(c.path) + '</td>' +
                    '<td class="mono wrap">' + escapeHtml(c.chain.join(' → ')) + '</td></tr>';
            });
            html += '</tbody></table>';
        }

        if (!cycles.length && !unresolved.length) {
            html += '<p class="table-empty">All $ref links resolve and none form a cycle.</p>';
        }

        output.innerHTML = html;
        setStatus(refs.length + ' ref' + (refs.length === 1 ? '' : 's') +
            (cycles.length ? ' · ' + cycles.length + ' cycle' : ''),
            cycles.length ? 'invalid' : (unresolved.length ? 'repaired' : 'valid'));
    }

    scanBtn.addEventListener('click', scan);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Scan $ref links for cycles and broken pointers.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            scan();
        }
    });
});
