document.addEventListener('DOMContentLoaded', () => {
    const leftInput = document.getElementById('jpg-left');
    const rightInput = document.getElementById('jpg-right');
    const output = document.getElementById('jpg-output');
    const statusEl = document.getElementById('jpg-status');
    const generateBtn = document.getElementById('btn-jpg-generate');
    const clearBtn = document.getElementById('btn-jpg-clear');
    const copyBtn = document.getElementById('btn-jpg-copy');
    if (!leftInput || !rightInput || !output || !statusEl || !generateBtn) return;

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

    let lastPatch = [];

    function generate() {
        const source = JSONCore.parseJson(leftInput.value);
        if (source.error) {
            output.innerHTML = '<p class="table-empty">Source JSON is invalid: ' + escapeHtml(source.error) + '</p>';
            setStatus('Invalid source', 'invalid');
            return;
        }
        const target = JSONCore.parseJson(rightInput.value);
        if (target.error) {
            output.innerHTML = '<p class="table-empty">Target JSON is invalid: ' + escapeHtml(target.error) + '</p>';
            setStatus('Invalid target', 'invalid');
            return;
        }

        lastPatch = JSONCore.generateJsonPatch(source.value, target.value);

        if (!lastPatch.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">No changes</div>' +
                '<div class="result-detail">The two documents are identical.</div></div></div>';
            setStatus('No changes', 'valid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item is-ok">' +
            '<div class="result-title">' + lastPatch.length + ' operation' + (lastPatch.length === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">RFC 6902 JSON Patch (add / remove / replace).</div></div></div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Op</th><th>Path</th><th>From</th><th>Value</th></tr></thead><tbody>';
        lastPatch.slice(0, 500).forEach((op) => {
            html += '<tr><td class="mono">' + escapeHtml(op.op) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(op.path) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(op.from || '—') + '</td>' +
                '<td class="mono wrap">' + escapeHtml(op.hasOwnProperty('value') ? JSONCore.clip(op.value, 120) : '—') + '</td></tr>';
        });
        html += '</tbody></table>';
        if (lastPatch.length > 500) html += '<p class="table-empty">Showing first 500 of ' + lastPatch.length + '.</p>';

        output.innerHTML = html;
        setStatus(lastPatch.length + ' op' + (lastPatch.length === 1 ? '' : 's'), 'valid');
    }

    generateBtn.addEventListener('click', generate);

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            if (!lastPatch.length) {
                setStatus('Nothing to copy', 'invalid');
                return;
            }
            UIUtils.copyToClipboard(JSON.stringify(lastPatch, null, 2), copyBtn);
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            leftInput.value = '';
            rightInput.value = '';
            lastPatch = [];
            output.innerHTML = '<p class="table-empty">Generate an RFC 6902 patch between two documents.</p>';
            setStatus('Awaiting Input', '');
            leftInput.focus();
        });
    }

    [leftInput, rightInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                generate();
            }
        });
    });
});
