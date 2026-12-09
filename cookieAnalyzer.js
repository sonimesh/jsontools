document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('cookie-input');
    const runBtn = document.getElementById('btn-cookie-analyze');
    const clearBtn = document.getElementById('btn-cookie-clear');
    const output = document.getElementById('cookie-output');
    const statusEl = document.getElementById('cookie-status');
    if (!input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function parseLine(line) {
        let s = line.trim();
        if (!s || s.charAt(0) === '#') return null;
        s = s.replace(/^set-cookie:\s*/i, '');
        const parts = s.split(';').map((x) => x.trim()).filter(Boolean);
        if (!parts.length) return null;
        const first = parts.shift();
        const eq = first.indexOf('=');
        if (eq === -1) return null;
        const name = first.slice(0, eq).trim();
        if (!name) return null;
        const attrs = {};
        parts.forEach((p) => {
            const i = p.indexOf('=');
            if (i === -1) attrs[p.toLowerCase()] = true;
            else attrs[p.slice(0, i).toLowerCase()] = p.slice(i + 1).trim();
        });
        return { name, value: first.slice(eq + 1).trim(), attrs };
    }

    function analyzeCookie(c, now) {
        const a = c.attrs;
        const samesite = typeof a.samesite === 'string' ? a.samesite.toLowerCase() : '';
        const secure = 'secure' in a;
        const httponly = 'httponly' in a;
        let expiry = null;
        if (a['max-age'] !== undefined) {
            const sec = Number(a['max-age']);
            if (Number.isFinite(sec)) expiry = now + sec * 1000;
        } else if (typeof a.expires === 'string') {
            const t = Date.parse(a.expires);
            if (Number.isFinite(t)) expiry = t;
        }
        const issues = [];
        if (!secure) issues.push({ level: 'warn', text: 'Missing Secure flag (cookie can be sent over HTTP).' });
        if (!httponly) issues.push({ level: 'warn', text: 'Missing HttpOnly flag (readable by JavaScript).' });
        if (!samesite) issues.push({ level: 'warn', text: 'SameSite not set (modern browsers default to Lax).' });
        else if (['lax', 'strict', 'none'].indexOf(samesite) === -1) issues.push({ level: 'error', text: 'Invalid SameSite value: ' + samesite });
        if (samesite === 'none' && !secure) issues.push({ level: 'error', text: 'SameSite=None requires Secure.' });
        if (expiry !== null) {
            if (expiry <= now) issues.push({ level: 'error', text: 'Cookie is expired.' });
            else if (expiry - now < 86400000) issues.push({ level: 'warn', text: 'Cookie expires within 24 hours.' });
        }
        return { expiry, secure, httponly, samesite, issues };
    }

    function fmtDate(t) {
        if (t === null) return 'Session';
        return new Date(t).toLocaleString();
    }

    function render() {
        const now = Date.now();
        const lines = input.value.split('\n');
        const cookies = lines.map(parseLine).filter(Boolean);
        if (!cookies.length) {
            output.innerHTML = '<p class="table-empty">Paste one or more Set-Cookie / Cookie lines.</p>';
            setStatus('Awaiting cookies', 'invalid');
            return;
        }
        let issueCount = 0, secureCount = 0, httpOnlyCount = 0;
        const rows = cookies.map((c) => {
            const info = analyzeCookie(c, now);
            issueCount += info.issues.length;
            if (info.secure) secureCount++;
            if (info.httponly) httpOnlyCount++;
            const attrs = Object.keys(c.attrs).map((k) => {
                const v = c.attrs[k] === true ? '' : '=' + c.attrs[k];
                return '<span class="cookie-attr">' + esc(k + v) + '</span>';
            }).join(' ');
            const level = info.issues.some((i) => i.level === 'error') ? 'is-error'
                : info.issues.length ? 'is-warn' : 'is-ok';
            return '<div class="result-item ' + level + '">' +
                '<div class="result-title">' + esc(c.name) + ' <span class="cookie-exp">' + esc(fmtDate(info.expiry)) + '</span></div>' +
                '<div class="cookie-value">' + esc(c.value.length > 120 ? c.value.slice(0, 119) + '…' : c.value) + '</div>' +
                (attrs ? '<div class="cookie-attrs">' + attrs + '</div>' : '') +
                (info.issues.length ? '<ul class="cookie-issues">' + info.issues.map((i) => '<li class="' + i.level + '">' + esc(i.text) + '</li>').join('') + '</ul>' : '<div class="cookie-ok">No attribute issues.</div>') +
                '</div>';
        }).join('');

        output.innerHTML =
            '<div class="har-card-row">' +
            '<div class="har-card"><span class="har-card-value">' + cookies.length + '</span><span class="har-card-label">Cookies</span></div>' +
            '<div class="har-card"><span class="har-card-value">' + secureCount + '</span><span class="har-card-label">Secure</span></div>' +
            '<div class="har-card"><span class="har-card-value">' + httpOnlyCount + '</span><span class="har-card-label">HttpOnly</span></div>' +
            '<div class="har-card' + (issueCount ? ' is-error' : '') + '"><span class="har-card-value">' + issueCount + '</span><span class="har-card-label">Issues</span></div>' +
            '</div>' +
            '<div class="har-section-title">Cookies</div>' +
            '<div class="result-list">' + rows + '</div>' +
            '<div class="har-section-title">SameSite behavior</div>' +
            '<div class="samesite-guide">' +
            '<div><strong>Strict</strong> — never sent on cross-site requests (strongest CSRF protection).</div>' +
            '<div><strong>Lax</strong> — sent on top-level GET navigations only (browser default).</div>' +
            '<div><strong>None</strong> — sent on all cross-site requests; <em>requires Secure</em>.</div>' +
            '<div class="muted">Missing SameSite → treated as Lax in modern browsers.</div>' +
            '</div>';
        setStatus(cookies.length + ' cookies · ' + issueCount + ' issue' + (issueCount === 1 ? '' : 's'), issueCount ? 'repaired' : 'valid');
    }

    if (runBtn) runBtn.addEventListener('click', render);
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    input.addEventListener('input', render);
    render();
});
