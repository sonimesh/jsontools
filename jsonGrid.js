document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('json-grid-input');
    const modeSelect = document.getElementById('json-grid-mode');
    const output = document.getElementById('json-grid-output');
    const statusEl = document.getElementById('json-grid-status');
    const renderBtn = document.getElementById('btn-json-grid-render');
    const clearBtn = document.getElementById('btn-json-grid-clear');
    if (!input || !modeSelect || !output || !statusEl || !renderBtn) return;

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

    function cell(value) {
        if (value === undefined) return '—';
        if (typeof value === 'string') {
            return escapeHtml(value.length > 80 ? value.slice(0, 79) + '…' : value);
        }
        return escapeHtml(JSONCore.clip(value, 80));
    }

    function recordsGrid(value) {
        const rows = value;
        const columns = [];
        rows.forEach((row) => {
            if (row !== null && typeof row === 'object' && !Array.isArray(row)) {
                Object.keys(row).forEach((k) => { if (columns.indexOf(k) === -1) columns.push(k); });
            }
        });
        columns.sort();
        let html = '<table class="data-table"><thead><tr>';
        columns.forEach((c) => { html += '<th>' + escapeHtml(c) + '</th>'; });
        html += '</tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr>';
            columns.forEach((c) => {
                html += '<td class="wrap">' + (row !== null && typeof row === 'object' && c in row ? cell(row[c]) : '—') + '</td>';
            });
            html += '</tr>';
        });
        html += '</tbody></table>';
        return { html: html, rows: rows.length, cols: columns.length };
    }

    function pathsGrid(value) {
        const leaves = JSONCore.flattenLeaves(value, '');
        let html = '<table class="data-table"><thead><tr><th>Path</th><th>Type</th><th>Value</th></tr></thead><tbody>';
        leaves.slice(0, 2000).forEach((leaf) => {
            html += '<tr><td class="mono wrap">' + escapeHtml(leaf.path) + '</td>' +
                '<td class="mono">' + escapeHtml(leaf.type) + '</td>' +
                '<td class="mono wrap">' + cell(leaf.value) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (leaves.length > 2000) html += '<p class="table-empty">Showing first 2000 of ' + leaves.length + ' rows.</p>';
        return { html: html, rows: leaves.length, cols: 3 };
    }

    function render() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        let mode = modeSelect.value;
        const value = parsed.value;
        const isArray = Array.isArray(value);
        const allObjects = isArray && value.length > 0 &&
            value.every((v) => v !== null && typeof v === 'object' && !Array.isArray(v));

        if (mode === 'auto') mode = (isArray && allObjects) ? 'records' : 'paths';

        const result = mode === 'records' && isArray ? recordsGrid(value) : pathsGrid(value);
        output.innerHTML = '<div class="grid-wrap">' + result.html + '</div>';
        setStatus(result.rows + ' rows · ' + result.cols + ' cols', 'valid');
    }

    renderBtn.addEventListener('click', render);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Render JSON as a grid.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            render();
        }
    });
});
