document.addEventListener('DOMContentLoaded', () => {
    const leftInput = document.getElementById('jsd-left');
    const rightInput = document.getElementById('jsd-right');
    const output = document.getElementById('jsd-output');
    const statusEl = document.getElementById('jsd-status');
    const compareBtn = document.getElementById('btn-jsd-compare');
    const clearBtn = document.getElementById('btn-jsd-clear');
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

        const diffs = JSONCore.diffStructural(left.value, right.value);
        if (!diffs.length) {
            output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
                '<div class="result-title">Structures match</div>' +
                '<div class="result-detail">Same types, keys and array lengths (values ignored).</div></div></div>';
            setStatus('Structures match', 'valid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item is-warn">' +
            '<div class="result-title">' + diffs.length + ' structural difference' + (diffs.length === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">Scalar values are ignored; only types, keys and lengths are compared.</div></div></div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Path</th><th>Change</th><th>Left</th><th>Right</th></tr></thead><tbody>';
        diffs.slice(0, 500).forEach((d) => {
            html += '<tr><td class="mono wrap">' + escapeHtml(d.path) + '</td>' +
                '<td>' + escapeHtml(d.kind) + '</td>' +
                '<td class="mono">' + escapeHtml(d.left === undefined ? '—' : d.left) + '</td>' +
                '<td class="mono">' + escapeHtml(d.right === undefined ? '—' : d.right) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (diffs.length > 500) html += '<p class="table-empty">Showing first 500 of ' + diffs.length + '.</p>';

        output.innerHTML = html;
        setStatus(diffs.length + ' structural', 'repaired');
    }

    compareBtn.addEventListener('click', compare);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            leftInput.value = '';
            rightInput.value = '';
            output.innerHTML = '<p class="table-empty">Compare the shape of two JSON documents.</p>';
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
