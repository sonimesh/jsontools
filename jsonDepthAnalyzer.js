document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jda-input');
    const output = document.getElementById('jda-output');
    const statusEl = document.getElementById('jda-status');
    const analyzeBtn = document.getElementById('btn-jda-analyze');
    const clearBtn = document.getElementById('btn-jda-clear');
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

        const perDepth = {};
        let maxDepth = 0;
        let leaves = 0;
        let branches = 0;
        const deepest = [];

        function walk(node, depth, path) {
            if (depth > maxDepth) maxDepth = depth;
            perDepth[depth] = (perDepth[depth] || 0) + 1;
            const t = JSONCore.getType(node);
            if (t === 'object' || t === 'array') {
                branches++;
                const keys = t === 'object' ? Object.keys(node) : node.map((_, i) => i);
                if (!keys.length) {
                    leaves++;
                    deepest.push({ path: path || '/', type: t, depth: depth });
                } else {
                    keys.forEach((key) => {
                        walk(node[key], depth + 1, (path || '') + '/' + JSONCore.escapeToken(key));
                    });
                }
            } else {
                leaves++;
                if (depth === maxDepth) deepest.push({ path: path || '/', type: t, depth: depth });
            }
        }

        walk(parsed.value, 0, '');

        const depths = Object.keys(perDepth).map(Number).sort((a, b) => a - b);

        let html = '<div class="stats-grid">';
        [['Max depth', maxDepth], ['Leaves', leaves], ['Branches', branches]].forEach((stat) => {
            html += '<div class="stat-card"><div class="stat-value">' + escapeHtml(String(stat[1])) +
                '</div><div class="stat-label">' + escapeHtml(stat[0]) + '</div></div>';
        });
        html += '</div>';

        html += '<table class="data-table"><thead><tr><th>Depth</th><th>Nodes</th></tr></thead><tbody>';
        depths.forEach((d) => {
            html += '<tr><td class="mono">' + d + '</td><td class="mono">' + perDepth[d] + '</td></tr>';
        });
        html += '</tbody></table>';

        if (deepest.length) {
            html += '<p class="field-label" style="margin:14px 0 6px">Nodes at max depth (first 20)</p>';
            html += '<table class="data-table"><thead><tr><th>Path</th><th>Type</th></tr></thead><tbody>';
            deepest.slice(0, 20).forEach((d) => {
                html += '<tr><td class="mono wrap">' + escapeHtml(d.path) + '</td>' +
                    '<td class="mono">' + escapeHtml(d.type) + '</td></tr>';
            });
            html += '</tbody></table>';
        }

        output.innerHTML = html;
        setStatus('Max depth ' + maxDepth, maxDepth > 12 ? 'repaired' : 'valid');
    }

    analyzeBtn.addEventListener('click', analyze);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Measure nesting depth of a JSON document.</p>';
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
