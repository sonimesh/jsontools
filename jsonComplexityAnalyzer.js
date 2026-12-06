document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jca-input');
    const output = document.getElementById('jca-output');
    const statusEl = document.getElementById('jca-status');
    const analyzeBtn = document.getElementById('btn-jca-analyze');
    const clearBtn = document.getElementById('btn-jca-clear');
    if (!input || !output || !statusEl || !analyzeBtn) return;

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

    function analyze() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        let nodes = 0;
        let objects = 0;
        let arrays = 0;
        let keys = 0;
        let scalars = 0;
        let maxDepth = 0;
        let maxFanout = 0;
        let containerCount = 0;

        function walk(node, depth) {
            nodes++;
            if (depth > maxDepth) maxDepth = depth;
            const t = JSONCore.getType(node);
            if (t === 'object') {
                objects++;
                const size = Object.keys(node).length;
                keys += size;
                if (size > maxFanout) maxFanout = size;
                containerCount++;
                Object.keys(node).forEach((k) => walk(node[k], depth + 1));
            } else if (t === 'array') {
                arrays++;
                if (node.length > maxFanout) maxFanout = node.length;
                containerCount++;
                node.forEach((v) => walk(v, depth + 1));
            } else {
                scalars++;
            }
        }

        walk(parsed.value, 0);

        const score = nodes + objects * 3 + arrays * 2 + maxDepth * 2 + keys;
        const avgFanout = containerCount ? (keys + nodes - 1 - scalars) / containerCount : 0;

        const rows = [
            ['Total nodes', nodes],
            ['Objects', objects],
            ['Arrays', arrays],
            ['Scalar leaves', scalars],
            ['Total keys', keys],
            ['Max depth', maxDepth],
            ['Max fan-out (children of one node)', maxFanout],
            ['Average fan-out', avgFanout.toFixed(2)],
            ['Complexity score', score]
        ];

        let html = '<div class="stats-grid">';
        [['Nodes', nodes], ['Depth', maxDepth], ['Score', score]].forEach((stat) => {
            html += '<div class="stat-card"><div class="stat-value">' + escapeHtml(String(stat[1])) +
                '</div><div class="stat-label">' + escapeHtml(stat[0]) + '</div></div>';
        });
        html += '</div>';

        html += '<table class="data-table"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr><td>' + escapeHtml(row[0]) + '</td><td class="mono">' + escapeHtml(String(row[1])) + '</td></tr>';
        });
        html += '</tbody></table>';
        html += '<p class="notice" style="margin-top:12px">Score = nodes + 3×objects + 2×arrays + 2×depth + keys. Higher means a more complex document.</p>';

        output.innerHTML = html;
        setStatus('Score ' + score, score > 500 ? 'repaired' : 'valid');
    }

    analyzeBtn.addEventListener('click', analyze);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Measure structural complexity of a JSON document.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            analyze();
        }
    });
});
