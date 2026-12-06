document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jpe-input');
    const pointerInput = document.getElementById('jpe-pointer');
    const output = document.getElementById('jpe-output');
    const statusEl = document.getElementById('jpe-status');
    const runBtn = document.getElementById('btn-jpe-run');
    const clearBtn = document.getElementById('btn-jpe-clear');
    if (!input || !pointerInput || !output || !statusEl || !runBtn) return;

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

    function normalize(value) {
        if (value === '' || value === undefined) return '/';
        return value.charAt(0) === '/' ? value : '/' + value;
    }

    function run() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const pointer = normalize(pointerInput.value.trim());
        const result = JSONCore.resolvePointer(parsed.value, pointer);

        if (!result.found) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-error">' +
                '<div class="result-title">Not found</div>' +
                '<div class="result-detail wrap">' + escapeHtml(result.error) + '</div></div></div>';
            setStatus('Not found', 'invalid');
            return;
        }

        const t = JSONCore.getType(result.value);
        let html = '<div class="stats-grid">' +
            '<div class="stat-card"><div class="stat-value">' + escapeHtml(t) + '</div><div class="stat-label">Type</div></div>' +
            '<div class="stat-card"><div class="stat-value">' + escapeHtml(pointer) + '</div><div class="stat-label">Pointer</div></div>' +
            '</div>';

        html += '<p class="field-label" style="margin:14px 0 6px">Resolved value</p>';
        html += '<pre class="code-viewer" style="max-height:260px">' +
            escapeHtml(JSON.stringify(result.value, null, 2)) + '</pre>';

        if (t === 'object' || t === 'array') {
            const entries = t === 'object' ? Object.keys(result.value).map((k) => [k, result.value[k]])
                : result.value.map((v, i) => [String(i), v]);
            html += '<p class="field-label" style="margin:14px 0 6px">Children (' + entries.length + ')</p>';
            if (!entries.length) {
                html += '<p class="table-empty">No children.</p>';
            } else {
                html += '<table class="data-table"><thead><tr><th>Key</th><th>Child pointer</th><th>Type</th></tr></thead><tbody>';
                entries.slice(0, 300).forEach((entry) => {
                    const childPointer = (pointer === '/' ? '' : pointer) + '/' + JSONCore.escapeToken(entry[0]);
                    html += '<tr><td class="mono wrap">' + escapeHtml(entry[0]) + '</td>' +
                        '<td><button type="button" class="btn btn-secondary btn-icon jpe-jump" data-pointer="' +
                        escapeHtml(childPointer) + '">' + escapeHtml(childPointer) + '</button></td>' +
                        '<td class="mono">' + escapeHtml(JSONCore.getType(entry[1])) + '</td></tr>';
                });
                html += '</tbody></table>';
                if (entries.length > 300) html += '<p class="table-empty">Showing first 300 of ' + entries.length + '.</p>';
            }
        }

        output.innerHTML = html;
        setStatus('Resolved ' + t, 'valid');

        Array.prototype.forEach.call(output.querySelectorAll('.jpe-jump'), (btn) => {
            btn.addEventListener('click', () => {
                pointerInput.value = btn.getAttribute('data-pointer');
                run();
            });
        });
    }

    runBtn.addEventListener('click', run);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            pointerInput.value = '/';
            output.innerHTML = '<p class="table-empty">Resolve an RFC 6901 JSON Pointer.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    pointerInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            run();
        }
    });
    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            run();
        }
    });
});
