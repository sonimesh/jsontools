document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('cors-input');
    const originInput = document.getElementById('cors-origin');
    const methodInput = document.getElementById('cors-method');
    const runBtn = document.getElementById('btn-cors-run');
    const clearBtn = document.getElementById('btn-cors-clear');
    const output = document.getElementById('cors-output');
    const statusEl = document.getElementById('cors-status');
    if (!input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function parseHeaders(text) {
        const map = {};
        text.split('\n').forEach((line) => {
            const t = line.trim();
            if (!t || /^HTTP\/\d/i.test(t)) return;
            const i = t.indexOf(':');
            if (i === -1) return;
            map[t.slice(0, i).trim().toLowerCase()] = t.slice(i + 1).trim();
        });
        return map;
    }

    function run() {
        const h = parseHeaders(input.value);
        if (!Object.keys(h).length) {
            output.innerHTML = '<p class="table-empty">Paste the response headers (including Access-Control-*).</p>';
            setStatus('Awaiting headers', 'invalid');
            return;
        }
        const origin = (originInput && originInput.value.trim()) || 'https://example.com';
        const method = ((methodInput && methodInput.value.trim()) || 'GET').toUpperCase();
        const acao = h['access-control-allow-origin'];
        const acac = (h['access-control-allow-credentials'] || '').toLowerCase();
        const acam = h['access-control-allow-methods'] || '';
        const acah = h['access-control-allow-headers'] || '';
        const expose = h['access-control-expose-headers'] || '';
        const maxAge = h['access-control-max-age'] || '';
        const checks = [];
        const add = (level, name, detail) => checks.push({ level, name, detail });

        if (!acao) add('fail', 'Access-Control-Allow-Origin', 'Missing — the browser blocks the response.');
        else if (acao === '*' && acac === 'true') add('fail', 'Allow-Origin + Credentials', 'Wildcard * is invalid with Access-Control-Allow-Credentials: true.');
        else if (acao === '*') add('warn', 'Access-Control-Allow-Origin', 'Wildcard * — allowed, but no credentialed requests.');
        else if (acao === origin) add('pass', 'Access-Control-Allow-Origin', 'Matches request origin.');
        else add('warn', 'Access-Control-Allow-Origin', 'Value "' + acao + '" does not match origin "' + origin + '".');

        add(acac === 'true' ? 'pass' : 'info', 'Access-Control-Allow-Credentials', acac === 'true' ? 'true (cookies/auth allowed).' : 'not enabled.');

        const simple = ['GET', 'HEAD', 'POST'].indexOf(method) !== -1;
        if (acam) {
            const list = acam.split(',').map((m) => m.trim().toUpperCase());
            if (acam === '*' || list.indexOf(method) !== -1) add('pass', 'Access-Control-Allow-Methods', method + ' allowed.');
            else add('fail', 'Access-Control-Allow-Methods', method + ' not listed (' + acam + ').');
        } else if (!simple) {
            add('fail', 'Access-Control-Allow-Methods', method + ' is not a simple method and no Allow-Methods header is present.');
        } else {
            add('info', 'Access-Control-Allow-Methods', 'Not set (simple method ' + method + ').');
        }

        add(acah ? 'pass' : 'info', 'Access-Control-Allow-Headers', acah || 'not set (only simple headers allowed).');
        if (expose) add('info', 'Access-Control-Expose-Headers', expose);
        if (maxAge) add('info', 'Access-Control-Max-Age', maxAge + 's preflight cache.');

        const blocked = checks.some((c) => c.level === 'fail');
        const banner = blocked
            ? '<div class="cors-verdict is-error">Preflight would be BLOCKED</div>'
            : '<div class="cors-verdict is-ok">Preflight would succeed' + (checks.some((c) => c.level === 'warn') ? ' (with warnings)' : '') + '</div>';
        const rows = checks.map((c) => '<div class="result-item is-' + (c.level === 'pass' ? 'ok' : c.level === 'fail' ? 'error' : c.level === 'warn' ? 'warn' : 'info') + '">' +
            '<div class="result-title">' + esc(c.name) + '</div><div class="result-detail">' + esc(c.detail) + '</div></div>').join('');
        const snippet = 'Access-Control-Allow-Origin: ' + (origin || '*') + '\n' +
            (acac === 'true' ? 'Access-Control-Allow-Credentials: true\n' : '') +
            (acam ? 'Access-Control-Allow-Methods: ' + acam + '\n' : '') +
            'Vary: Origin';
        output.innerHTML = banner + '<div class="har-section-title">Checks</div><div class="result-list">' + rows + '</div>' +
            '<div class="har-section-title">Recommended headers</div><pre class="cors-snippet">' + esc(snippet) + '</pre>';
        setStatus(blocked ? 'Blocked' : 'Allowed', blocked ? 'invalid' : 'valid');
    }

    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    input.addEventListener('input', run);
    [originInput, methodInput].forEach((el) => { if (el) el.addEventListener('input', run); });
    run();
});
