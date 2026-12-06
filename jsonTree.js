document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('json-tree-input');
    const output = document.getElementById('json-tree-output');
    const statusEl = document.getElementById('json-tree-status');
    const renderBtn = document.getElementById('btn-json-tree-render');
    const clearBtn = document.getElementById('btn-json-tree-clear');
    if (!input || !output || !statusEl || !renderBtn) return;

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

    let nodes = 0;

    function leafHtml(value) {
        const t = JSONCore.getType(value);
        let shown;
        if (t === 'string') shown = JSON.stringify(value);
        else shown = String(value);
        if (shown.length > 60) shown = shown.slice(0, 59) + '…';
        return '<span class="json-tree-type type-' + t + '">' + t + '</span>' +
            '<span class="json-tree-value">' + escapeHtml(shown) + '</span>';
    }

    function branchHtml(label, node, path) {
        nodes++;
        const t = JSONCore.getType(node);
        const isObject = t === 'object';
        const entries = isObject ? Object.keys(node).map((k) => [k, node[k]])
            : node.map((v, i) => [String(i), v]);
        const summary = '<span class="json-tree-key">' + escapeHtml(label) + '</span>' +
            '<span class="json-tree-type type-' + t + '">' + t + '</span>' +
            '<span class="json-tree-count">' + entries.length + '</span>';
        let inner = '<ul class="json-tree">';
        entries.forEach((entry) => {
            const childPath = path + '/' + JSONCore.escapeToken(entry[0]);
            const child = entry[1];
            const ct = JSONCore.getType(child);
            if (ct === 'object' || ct === 'array') {
                inner += '<li>' + branchHtml(entry[0], child, childPath) + '</li>';
            } else {
                nodes++;
                inner += '<li><div class="json-tree-node">' +
                    '<span class="json-tree-key">' + escapeHtml(entry[0]) + '</span>' +
                    leafHtml(child) + '</div></li>';
            }
        });
        inner += '</ul>';
        return '<details class="json-tree-node" open><summary>' + summary + '</summary>' + inner + '</details>';
    }

    function render() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        nodes = 0;
        const t = JSONCore.getType(parsed.value);
        let html;
        if (t === 'object' || t === 'array') {
            html = branchHtml('root', parsed.value, '');
        } else {
            nodes = 1;
            html = '<div class="json-tree-node"><span class="json-tree-key">root</span>' + leafHtml(parsed.value) + '</div>';
        }

        output.innerHTML = '<div class="json-tree-root">' + html + '</div>';
        setStatus(nodes + ' node' + (nodes === 1 ? '' : 's'), 'valid');
    }

    renderBtn.addEventListener('click', render);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Render JSON as an expandable tree.</p>';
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
