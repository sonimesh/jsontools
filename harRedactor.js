document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('har-redact-input');
    const output = document.getElementById('har-redact-output');
    const runBtn = document.getElementById('btn-har-redact');
    const copyBtn = document.getElementById('btn-har-redact-copy');
    const clearBtn = document.getElementById('btn-har-redact-clear');
    const statusEl = document.getElementById('har-redact-status');
    if (!input || !output) return;

    const REDACTED = '[REDACTED]';
    const SENSITIVE_HEADER = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|x-auth-token|api-key|x-csrf-token|x-xsrf-token)$/i;
    const SENSITIVE_PARAM = /(token|key|secret|password|passwd|pwd|auth|session|sig|signature|credential)/i;

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    let count = 0;

    function redactHeaders(list) {
        if (!Array.isArray(list)) return;
        list.forEach((h) => {
            if (!h || typeof h.name !== 'string') return;
            if (SENSITIVE_HEADER.test(h.name.trim())) {
                if (h.value !== REDACTED) { h.value = REDACTED; count++; }
            }
        });
    }

    function redactCookies(list) {
        if (!Array.isArray(list)) return;
        list.forEach((c) => {
            if (!c) return;
            if ('value' in c && c.value !== REDACTED) { c.value = REDACTED; count++; }
        });
    }

    function redactQuery(list) {
        if (!Array.isArray(list)) return;
        list.forEach((p) => {
            if (!p || typeof p.name !== 'string') return;
            if (SENSITIVE_PARAM.test(p.name) && p.value !== REDACTED) { p.value = REDACTED; count++; }
        });
    }

    function walkHar(obj) {
        const entries = (obj && obj.log && Array.isArray(obj.log.entries)) ? obj.log.entries
            : Array.isArray(obj) ? obj
            : (obj && Array.isArray(obj.entries)) ? obj.entries
            : null;
        if (!entries) throw new Error('Not a HAR file: expected log.entries[]');
        entries.forEach((e) => {
            const req = e.request || {};
            const res = e.response || {};
            redactHeaders(req.headers);
            redactHeaders(res.headers);
            redactCookies(req.cookies);
            redactCookies(res.cookies);
            redactQuery(req.queryString);
            if (Array.isArray(e.cookies)) redactCookies(e.cookies);
        });
    }

    function run() {
        const text = input.value.trim();
        if (!text) {
            output.value = '';
            setStatus('Paste a HAR file', 'invalid');
            return;
        }
        let data;
        try { data = JSON.parse(text); }
        catch (e) { output.value = ''; setStatus('Invalid JSON: ' + e.message, 'invalid'); return; }
        count = 0;
        try { walkHar(data); }
        catch (e) { output.value = ''; setStatus(e.message, 'invalid'); return; }
        output.value = JSON.stringify(data, null, 2);
        setStatus(count + ' value' + (count === 1 ? '' : 's') + ' redacted', count ? 'valid' : 'repaired');
    }

    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => {
        input.value = '';
        output.value = '';
        setStatus('Awaiting HAR', '');
        input.focus();
    });
    if (copyBtn) copyBtn.addEventListener('click', () => UIUtils.copyToClipboard(output.value, copyBtn));
    input.addEventListener('input', () => { if (input.value.trim()) run(); else { output.value = ''; setStatus('Awaiting HAR', ''); } });
    run();
});
