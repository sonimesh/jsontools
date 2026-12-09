document.addEventListener('DOMContentLoaded', () => {
    const inputA = document.getElementById('har-input');
    const inputB = document.getElementById('har-input-b');
    const analyzeBtn = document.getElementById('btn-har-analyze');
    const clearBtn = document.getElementById('btn-har-clear');
    const output = document.getElementById('har-output');
    const statusEl = document.getElementById('har-status');
    if (!inputA || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function parseHar(text) {
        let data;
        try { data = JSON.parse(text); } catch (e) { throw new Error('Invalid JSON: ' + e.message); }
        let entries = null;
        if (data && data.log && Array.isArray(data.log.entries)) entries = data.log.entries;
        else if (Array.isArray(data)) entries = data;
        else if (data && Array.isArray(data.entries)) entries = data.entries;
        if (!entries) throw new Error('Not a HAR file: expected log.entries[]');
        return { data, entries };
    }

    function entryMs(e) {
        if (typeof e.time === 'number' && e.time > 0) return e.time;
        const t = e.timings || {};
        let sum = 0;
        ['blocked', 'dns', 'connect', 'send', 'wait', 'receive', 'ssl'].forEach((k) => {
            if (typeof t[k] === 'number' && t[k] > 0) sum += t[k];
        });
        return sum;
    }

    function entrySize(e) {
        const r = e.response || {};
        const c = r.content || {};
        if (typeof c.size === 'number' && c.size > 0) return c.size;
        if (typeof r.bodySize === 'number' && r.bodySize > 0) return r.bodySize;
        return 0;
    }

    function fmtMs(ms) {
        if (ms >= 1000) return (ms / 1000).toFixed(2) + ' s';
        return Math.round(ms) + ' ms';
    }

    function fmtBytes(n) {
        if (!n) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        let i = 0, v = n;
        while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
        return (i === 0 ? v : v.toFixed(1)) + ' ' + units[i];
    }

    function summarize(entries) {
        let total = 0, size = 0, errors = 0, slowest = null, slowestMs = -1;
        const statuses = {};
        entries.forEach((e) => {
            const ms = entryMs(e);
            total += ms;
            size += entrySize(e);
            const status = (e.response && e.response.status) || 0;
            statuses[status] = (statuses[status] || 0) + 1;
            if (status >= 400 || status === 0) errors++;
            if (ms > slowestMs) { slowestMs = ms; slowest = e; }
        });
        return { count: entries.length, total, size, errors, slowest, slowestMs, statuses };
    }

    function card(label, value, cls) {
        return '<div class="har-card' + (cls ? ' ' + cls : '') + '"><span class="har-card-value">' + esc(value) + '</span><span class="har-card-label">' + esc(label) + '</span></div>';
    }

    function statusClass(status) {
        if (!status) return 'is-error';
        if (status >= 500) return 'is-error';
        if (status >= 400) return 'is-warn';
        if (status >= 300) return 'is-info';
        return 'is-ok';
    }

    function waterfall(entries) {
        const max = Math.max(1, ...entries.map(entryMs));
        const rows = entries.map((e, i) => {
            const url = (e.request && e.request.url) || '(no url)';
            const method = (e.request && e.request.method) || 'GET';
            const status = (e.response && e.response.status) || 0;
            const ms = entryMs(e);
            const pct = Math.max(1, Math.round((ms / max) * 100));
            const size = fmtBytes(entrySize(e));
            return '<div class="har-row">' +
                '<span class="har-idx">' + (i + 1) + '</span>' +
                '<span class="har-method">' + esc(method) + '</span>' +
                '<span class="har-code ' + statusClass(status) + '">' + (status || 'ERR') + '</span>' +
                '<span class="har-url" title="' + esc(url) + '">' + esc(url) + '</span>' +
                '<span class="har-time">' + esc(fmtMs(ms)) + '</span>' +
                '<span class="har-size">' + esc(size) + '</span>' +
                '<span class="har-track"><span class="har-bar ' + statusClass(status) + '" style="width:' + pct + '%"></span></span>' +
                '</div>';
        }).join('');
        return '<div class="har-table">' + rows + '</div>';
    }

    function comparison(a, b) {
        const diff = (x, y) => {
            const d = y - x;
            const cls = d > 0 ? 'is-warn' : d < 0 ? 'is-ok' : '';
            const sign = d > 0 ? '+' : '';
            return '<span class="har-delta ' + cls + '">' + sign + esc(String(d)) + '</span>';
        };
        return '<div class="har-compare">' +
            '<div class="har-compare-title">Comparison (B vs A)</div>' +
            '<div class="har-card-row">' +
            card('Requests', a.count + ' → ' + b.count, '') +
            card('Total time', fmtMs(a.total) + ' → ' + fmtMs(b.total), '') +
            card('Transferred', fmtBytes(a.size) + ' → ' + fmtBytes(b.size), '') +
            card('Errors', a.errors + ' → ' + b.errors, '') +
            '</div>' +
            '<div class="har-diff-line">Δ requests ' + diff(a.count, b.count) + ' · Δ time ' + diff(Math.round(a.total), Math.round(b.total)) + ' ms · Δ size ' + diff(a.size, b.size) + ' B</div>' +
            '</div>';
    }

    function render(primary, secondary) {
        const s = summarize(primary.entries);
        let html = '<div class="har-card-row">' +
            card('Requests', s.count) +
            card('Transferred', fmtBytes(s.size)) +
            card('Total time', fmtMs(s.total)) +
            card('Errors', s.errors, s.errors ? 'is-error' : '') +
            '</div>';
        if (secondary) html += comparison(s, summarize(secondary.entries));
        if (s.slowest) {
            const url = (s.slowest.request && s.slowest.request.url) || '';
            html += '<div class="har-slowest">Slowest: <strong>' + esc(fmtMs(s.slowestMs)) + '</strong> — ' + esc(url) + '</div>';
        }
        html += '<div class="har-section-title">Request waterfall</div>';
        html += primary.entries.length ? waterfall(primary.entries) : '<p class="table-empty">No entries.</p>';
        output.innerHTML = html;
    }

    function run() {
        const text = inputA.value.trim();
        if (!text) { setStatus('Paste a HAR file', 'invalid'); output.innerHTML = '<p class="table-empty">Paste a HAR (log.entries[]) to analyze.</p>'; return; }
        let primary;
        try { primary = parseHar(text); } catch (e) { setStatus(e.message, 'invalid'); output.innerHTML = '<p class="table-empty">' + esc(e.message) + '</p>'; return; }
        let secondary = null;
        if (inputB && inputB.value.trim()) {
            try { secondary = parseHar(inputB.value.trim()); }
            catch (e) { setStatus('Compare HAR invalid: ' + e.message, 'invalid'); output.innerHTML = '<p class="table-empty">' + esc(e.message) + '</p>'; return; }
        }
        render(primary, secondary);
        setStatus(primary.entries.length + ' requests' + (secondary ? ' · compared' : ''), 'valid');
    }

    if (analyzeBtn) analyzeBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => {
        inputA.value = '';
        if (inputB) inputB.value = '';
        output.innerHTML = '<p class="table-empty">Paste a HAR (log.entries[]) to analyze.</p>';
        setStatus('Awaiting HAR', '');
        inputA.focus();
    });
    inputA.addEventListener('input', run);
    if (inputB) inputB.addEventListener('input', run);
    run();
});
