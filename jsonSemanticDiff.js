document.addEventListener('DOMContentLoaded', () => {
    const leftInput = document.getElementById('jsn-left');
    const rightInput = document.getElementById('jsn-right');
    const output = document.getElementById('jsn-output');
    const statusEl = document.getElementById('jsn-status');
    const compareBtn = document.getElementById('btn-jsn-compare');
    const clearBtn = document.getElementById('btn-jsn-clear');
    if (!leftInput || !rightInput || !output || !statusEl || !compareBtn) return;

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

    function compare() {
        const left = JSONCore.parseJson(leftInput.value);
        const right = JSONCore.parseJson(rightInput.value);
        if (left.error) {
            output.innerHTML = '<p class="table-empty">Left JSON is invalid: ' + escapeHtml(left.error) + '</p>';
            setStatus('Invalid left JSON', 'invalid');
            return;
        }
        if (right.error) {
            output.innerHTML = '<p class="table-empty">Right JSON is invalid: ' + escapeHtml(right.error) + '</p>';
            setStatus('Invalid right JSON', 'invalid');
            return;
        }

        const diffs = JSONCore.diffSemantic(left.value, right.value);
        if (!diffs.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">Semantically equal</div>' +
                '<div class="result-detail">Key order and number formatting are ignored; values match.</div></div></div>';
            setStatus('Semantically equal', 'valid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item is-warn">' +
            '<div class="result-title">' + diffs.length + ' semantic difference' + (diffs.length === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">Key order and numeric formatting (1 vs 1.0) do not count as differences.</div></div></div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Path</th><th>Change</th><th>Left</th><th>Right</th></tr></thead><tbody>';
        diffs.slice(0, 500).forEach((d) => {
            html += '<tr><td class="mono wrap">' + escapeHtml(d.path) + '</td>' +
                '<td>' + escapeHtml(d.kind) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(d.left === undefined ? '—' : JSONCore.clip(d.left)) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(d.right === undefined ? '—' : JSONCore.clip(d.right)) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (diffs.length > 500) html += '<p class="table-empty">Showing first 500 of ' + diffs.length + '.</p>';

        output.innerHTML = html;
        setStatus(diffs.length + ' semantic', 'repaired');
    }

    compareBtn.addEventListener('click', compare);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            leftInput.value = '';
            rightInput.value = '';
            output.innerHTML = '<p class="table-empty">Compare the meaning of two JSON documents.</p>';
            setStatus('Awaiting Input', '');
            leftInput.focus();
        });
    }

    [leftInput, rightInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                compare();
            }
        });
    });
});
