document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jpd-input');
    const pathInput = document.getElementById('jpd-path');
    const output = document.getElementById('jpd-output');
    const statusEl = document.getElementById('jpd-status');
    const runBtn = document.getElementById('btn-jpd-run');
    const clearBtn = document.getElementById('btn-jpd-clear');
    if (!input || !pathInput || !output || !statusEl || !runBtn) return;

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

    function run() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const path = pathInput.value.trim() || '$';
        let steps;
        try {
            steps = window.JSONPathEngine.parse(path);
        } catch (err) {
            output.innerHTML = '<p class="table-empty">' + escapeHtml(err.message) + '</p>';
            setStatus('Invalid path', 'invalid');
            return;
        }

        const matches = window.JSONPathEngine.collect(parsed.value, steps);

        if (!matches.length) {
            output.innerHTML = '<p class="table-empty">No matches for ' + escapeHtml(path) + '</p>';
            setStatus('0 matches', 'invalid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item is-ok">' +
            '<div class="result-title">' + matches.length + ' match' + (matches.length === 1 ? '' : 'es') + '</div>' +
            '<div class="result-detail wrap">' + escapeHtml(path) + '</div></div></div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>#</th><th>Type</th><th>Value</th></tr></thead><tbody>';
        matches.slice(0, 200).forEach((m, idx) => {
            html += '<tr><td class="mono">' + (idx + 1) + '</td>' +
                '<td class="mono">' + escapeHtml(JSONCore.getType(m)) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(JSONCore.clip(m, 200)) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (matches.length > 200) html += '<p class="table-empty">Showing first 200 of ' + matches.length + '.</p>';

        output.innerHTML = html;
        setStatus(matches.length + ' match' + (matches.length === 1 ? '' : 'es'), 'valid');
    }

    runBtn.addEventListener('click', run);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            pathInput.value = '$';
            output.innerHTML = '<p class="table-empty">Evaluate a JSONPath expression.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    pathInput.addEventListener('keydown', (event) => {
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
