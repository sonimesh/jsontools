document.addEventListener('DOMContentLoaded', () => {
    const modeSel = document.getElementById('csp-mode');
    const input = document.getElementById('csp-input');
    const buildOptions = document.getElementById('csp-build-options');
    const runBtn = document.getElementById('btn-csp-run');
    const clearBtn = document.getElementById('btn-csp-clear');
    const output = document.getElementById('csp-output');
    const statusEl = document.getElementById('csp-status');
    if (!input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    const BUILD_MAP = [
        ['csp-default', "default-src 'self'"],
        ['csp-script', "script-src 'self'"],
        ['csp-style', "style-src 'self'"],
        ['csp-img', "img-src 'self' data:"],
        ['csp-connect', "connect-src 'self'"],
        ['csp-font', "font-src 'self'"],
        ['csp-object', "object-src 'none'"],
        ['csp-base', "base-uri 'self'"],
        ['csp-frame', "frame-ancestors 'none'"],
        ['csp-form', "form-action 'self'"],
        ['csp-upgrade', 'upgrade-insecure-requests']
    ];

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function syncMode() {
        const build = modeSel && modeSel.value === 'build';
        if (buildOptions) buildOptions.classList.toggle('hidden', !build);
        input.classList.toggle('hidden', !!build);
    }

    function build() {
        const lines = [];
        BUILD_MAP.forEach(([id, directive]) => {
            const cb = document.getElementById(id);
            if (cb && cb.checked) lines.push(directive);
        });
        if (!lines.length) {
            output.textContent = 'Select at least one directive.';
            setStatus('Nothing selected', 'invalid');
            return;
        }
        const policy = lines.join('; ');
        output.textContent = policy;
        setStatus(lines.length + ' directives', 'valid');
    }

    function analyze() {
        const raw = input.value.trim();
        if (!raw) { output.textContent = 'Paste a Content-Security-Policy value.'; setStatus('Awaiting policy', 'invalid'); return; }
        const directives = {};
        raw.split(';').forEach((part) => {
            const tokens = part.trim().split(/\s+/).filter(Boolean);
            if (!tokens.length) return;
            const name = tokens.shift().toLowerCase();
            directives[name] = tokens;
        });
        const issues = [];
        const add = (level, msg) => issues.push({ level, msg });
        if (!directives['default-src']) add('error', "Missing default-src (fallback for all resource types).");
        const script = directives['script-src'] || directives['default-src'] || [];
        if (script.indexOf("'unsafe-inline'") !== -1) add('warn', "script-src allows 'unsafe-inline' (weakens XSS protection).");
        if (script.indexOf("'unsafe-eval'") !== -1) add('warn', "script-src allows 'unsafe-eval'.");
        if (script.indexOf('*') !== -1) add('error', 'script-src allows wildcard *.');
        if (!directives['object-src']) add('warn', "Missing object-src (set 'none').");
        else if (directives['object-src'].indexOf("'none'") === -1) add('warn', "object-src is not 'none'.");
        if (!directives['base-uri']) add('warn', 'Missing base-uri.');
        if (!directives['frame-ancestors']) add('warn', 'Missing frame-ancestors.');
        Object.keys(directives).forEach((name) => {
            if (directives[name].indexOf('*') !== -1) add('warn', name + ' uses wildcard *.');
            if (directives[name].some((s) => /^http:/i.test(s))) add('warn', name + ' allows insecure http: sources.');
        });
        const dirRows = Object.keys(directives).map((name) => '<div class="csp-dir"><span class="csp-dir-name">' + esc(name) + '</span><span class="csp-dir-src">' + (directives[name].length ? esc(directives[name].join(' ')) : '<em>(none)</em>') + '</span></div>').join('');
        const issueRows = issues.length
            ? issues.map((i) => '<div class="result-item is-' + (i.level === 'error' ? 'error' : 'warn') + '"><div class="result-title">' + esc(i.msg) + '</div></div>').join('')
            : '<div class="result-item is-ok"><div class="result-title">No issues detected.</div></div>';
        output.innerHTML =
            '<div class="har-section-title">Parsed directives</div><div class="csp-dirs">' + dirRows + '</div>' +
            '<div class="har-section-title">Findings</div><div class="result-list">' + issueRows + '</div>';
        const errs = issues.filter((i) => i.level === 'error').length;
        setStatus(Object.keys(directives).length + ' directives · ' + issues.length + ' finding' + (issues.length === 1 ? '' : 's'), errs ? 'invalid' : issues.length ? 'repaired' : 'valid');
    }

    function violations() {
        const raw = input.value.trim();
        if (!raw) { output.textContent = 'Paste a CSP violation report (JSON).'; setStatus('Awaiting report', 'invalid'); return; }
        let data;
        try { data = JSON.parse(raw); } catch (e) { output.textContent = 'Invalid JSON: ' + e.message; setStatus('Invalid report', 'invalid'); return; }
        let reports = [];
        if (Array.isArray(data)) reports = data;
        else if (data['csp-report']) reports = [data['csp-report']];
        else if (Array.isArray(data.reports)) reports = data.reports;
        else if (data['violated-directive'] || data['effective-directive'] || data['blocked-uri']) reports = [data];
        if (!reports.length) { output.textContent = 'No reports found (expected csp-report / reports[] / array).'; setStatus('No reports', 'invalid'); return; }
        const groups = {};
        reports.forEach((r) => {
            const d = r['effective-directive'] || r['violated-directive'] || r['directive'] || '(unknown)';
            const key = String(d).split(/\s+/)[0];
            groups[key] = (groups[key] || 0) + 1;
        });
        const rows = reports.map((r, i) => {
            const blocked = r['blocked-uri'] || '(inline)';
            const dir = r['effective-directive'] || r['violated-directive'] || r['directive'] || '—';
            const doc = r['document-uri'] || r['documentURI'] || '';
            const sample = r['script-sample'];
            return '<div class="result-item is-warn">' +
                '<div class="result-title">#' + (i + 1) + ' ' + esc(dir) + ' blocked ' + esc(blocked) + '</div>' +
                '<div class="result-detail">' + (doc ? 'on ' + esc(doc) : '') + (sample ? ' · sample: ' + esc(sample) : '') + '</div>' +
                '</div>';
        }).join('');
        const groupRows = Object.keys(groups).map((k) => '<div class="csp-dir"><span class="csp-dir-name">' + esc(k) + '</span><span class="csp-dir-src">' + groups[k] + ' violation' + (groups[k] === 1 ? '' : 's') + '</span></div>').join('');
        output.innerHTML =
            '<div class="har-section-title">Blocked by directive</div><div class="csp-dirs">' + groupRows + '</div>' +
            '<div class="har-section-title">Violations (' + reports.length + ')</div><div class="result-list">' + rows + '</div>';
        setStatus(reports.length + ' violations', 'repaired');
    }

    function run() {
        const mode = modeSel ? modeSel.value : 'analyze';
        if (mode === 'build') build();
        else if (mode === 'violations') violations();
        else analyze();
    }

    if (modeSel) modeSel.addEventListener('change', () => { syncMode(); run(); });
    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => { if (!input.classList.contains('hidden')) input.value = ''; run(); });
    input.addEventListener('input', () => { if (!input.classList.contains('hidden')) run(); });
    document.querySelectorAll('#csp-build-options input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => { if (modeSel && modeSel.value === 'build') run(); }));
    syncMode();
    run();
});
