document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jdk-input');
    const output = document.getElementById('jdk-output');
    const statusEl = document.getElementById('jdk-status');
    const scanBtn = document.getElementById('btn-jdk-scan');
    const clearBtn = document.getElementById('btn-jdk-clear');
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

    function scan() {
        if (!input.value.trim()) {
            output.innerHTML = '<p class="table-empty">Paste JSON with potential duplicate keys.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const result = JSONCore.parseWithDuplicates(input.value);
        if (result.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(result.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        if (!result.duplicates.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">No duplicate keys</div>' +
                '<div class="result-detail">Every object key appears at most once.</div></div></div>';
            setStatus('No duplicates', 'valid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item is-warn">' +
            '<div class="result-title">' + result.duplicates.length + ' duplicate key' +
            (result.duplicates.length === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">Standard JSON.parse keeps the last value; these earlier values are silently dropped.</div></div></div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Path</th><th>Key</th><th>First value (dropped)</th><th>Last value (kept)</th></tr></thead><tbody>';
        result.duplicates.slice(0, 500).forEach((d) => {
            html += '<tr><td class="mono wrap">' + escapeHtml(d.path) + '</td>' +
                '<td class="mono">' + escapeHtml(d.key) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(JSONCore.clip(d.previous)) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(JSONCore.clip(d.value)) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (result.duplicates.length > 500) {
            html += '<p class="table-empty">Showing first 500 of ' + result.duplicates.length + '.</p>';
        }

        output.innerHTML = html;
        setStatus(result.duplicates.length + ' duplicate' + (result.duplicates.length === 1 ? '' : 's'), 'repaired');
    }

    scanBtn.addEventListener('click', scan);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Find duplicate object keys JSON.parse hides.</p>';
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
