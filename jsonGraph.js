document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('json-graph-input');
    const output = document.getElementById('json-graph-output');
    const statusEl = document.getElementById('json-graph-status');
    const renderBtn = document.getElementById('btn-json-graph-render');
    const clearBtn = document.getElementById('btn-json-graph-clear');
    if (!input || !output || !statusEl || !renderBtn) return;

    const MAX_NODES = 250;
    const ROW_H = 34;
    const NODE_W = 150;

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

    function buildTree(value, label, depth, state) {
        if (state.count >= MAX_NODES || state.truncated) {
            state.truncated = true;
            return null;
        }
        const node = { label: label, type: JSONCore.getType(value), children: [] };
        state.count++;
        const t = node.type;
        if (t === 'object') {
            Object.keys(value).forEach((key) => {
                const child = buildTree(value[key], key, depth + 1, state);
                if (child) node.children.push(child);
            });
        } else if (t === 'array') {
            value.forEach((v, i) => {
                const child = buildTree(v, String(i), depth + 1, state);
                if (child) node.children.push(child);
            });
        }
        return node;
    }

    function layout(root) {
        let maxDepth = 0;
        let nextLeaf = 0;

        function measure(node, depth) {
            if (depth > maxDepth) maxDepth = depth;
            if (!node.children.length) {
                node.leafIndex = nextLeaf++;
                return;
            }
            node.children.forEach((c) => measure(c, depth + 1));
        }
        measure(root, 0);

        function place(node, depth) {
            node.x = depth * (NODE_W + 70);
            if (!node.children.length) {
                node.y = node.leafIndex * ROW_H + ROW_H;
                return;
            }
            node.children.forEach((c) => place(c, depth + 1));
            const first = node.children[0].y;
            const last = node.children[node.children.length - 1].y;
            node.y = (first + last) / 2;
        }
        place(root, 0);

        const width = (maxDepth + 1) * (NODE_W + 70) + 40;
        const height = Math.max(nextLeaf * ROW_H + ROW_H * 2, 220);
        return { width: width, height: height };
    }

    function draw(root, size, state) {
        const parts = [];
        const edges = [];

        function walk(node, parent) {
            if (parent) {
                const x1 = parent.x + NODE_W;
                const y1 = parent.y + 14;
                const x2 = node.x;
                const y2 = node.y + 14;
                const mid = (x1 + x2) / 2;
                edges.push('<path d="M' + x1 + ',' + y1 + ' C' + mid + ',' + y1 + ' ' + mid + ',' + y2 + ' ' + x2 + ',' + y2 + '" class="graph-edge"/>');
            }
            const short = node.label.length > 14 ? node.label.slice(0, 13) + '…' : node.label;
            parts.push('<g class="graph-node graph-type-' + node.type + '" transform="translate(' + Math.round(node.x) + ',' + Math.round(node.y) + ')">' +
                '<rect width="' + NODE_W + '" height="28" rx="6"/>' +
                '<text x="8" y="19" class="graph-label">' + escapeHtml(short) + '</text>' +
                '<title>' + escapeHtml(node.label) + ' (' + node.type + ')</title></g>');
            node.children.forEach((c) => walk(c, node));
        }
        walk(root, null);

        void state;
        return '<svg class="graph-svg" viewBox="0 0 ' + size.width + ' ' + size.height + '" width="' + size.width + '" height="' + size.height + '" role="img" aria-label="JSON graph">' +
            edges.join('') + parts.join('') + '</svg>';
    }

    function render() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const state = { count: 0, truncated: false };
        const root = buildTree(parsed.value, 'root', 0, state);
        if (!root) {
            output.innerHTML = '<p class="table-empty">Document is empty.</p>';
            setStatus('Empty document', 'invalid');
            return;
        }

        const size = layout(root);
        output.innerHTML = '<div class="graph-scroll">' + draw(root, size, state) + '</div>';

        let msg = state.count + ' node' + (state.count === 1 ? '' : 's');
        if (state.truncated) msg += ' · truncated at ' + MAX_NODES;
        setStatus(msg, state.truncated ? 'repaired' : 'valid');
    }

    renderBtn.addEventListener('click', render);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Render JSON as a graph.</p>';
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
