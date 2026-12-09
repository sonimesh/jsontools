document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('headers-input');
    const urlInput = document.getElementById('headers-url');
    const runBtn = document.getElementById('btn-headers-check');
    const fetchBtn = document.getElementById('btn-headers-fetch');
    const clearBtn = document.getElementById('btn-headers-clear');
    const output = document.getElementById('headers-output');
    const statusEl = document.getElementById('headers-status');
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
            const name = t.slice(0, i).trim().toLowerCase();
            const value = t.slice(i + 1).trim();
            if (!name) return;
            map[name] = map[name] ? map[name] + ', ' + value : value;
        });
        return map;
    }

    function check(h) {
        const results = [];
        const has = (k) => Object.prototype.hasOwnProperty.call(h, k);
        const v = (k) => h[k] || '';

        const csp = v('content-security-policy');
        if (!csp) results.push({ name: 'Content-Security-Policy', status: 'fail', detail: 'Missing — primary XSS mitigation.' });
        else if (/unsafe-inline|unsafe-eval|\*/i.test(csp)) results.push({ name: 'Content-Security-Policy', status: 'warn', detail: 'Present but allows unsafe-inline / unsafe-eval / wildcard.' });
        else results.push({ name: 'Content-Security-Policy', status: 'pass', detail: 'Present and restrictive.' });

        const hsts = v('strict-transport-security');
        if (!hsts) results.push({ name: 'Strict-Transport-Security', status: 'fail', detail: 'Missing — enforce HTTPS.' });
        else {
            const m = /max-age\s*=\s*(\d+)/i.exec(hsts);
            const age = m ? Number(m[1]) : 0;
            if (age >= 31536000) results.push({ name: 'Strict-Transport-Security', status: 'pass', detail: 'max-age=' + age + ' (' + (/includeSubDomains/i.test(hsts) ? 'includes subdomains' : 'consider includeSubDomains') + ').' });
            else results.push({ name: 'Strict-Transport-Security', status: 'warn', detail: 'max-age=' + age + ' — use ≥ 31536000 (1 year).' });
        }

        const xcto = v('x-content-type-options');
        if (/nosniff/i.test(xcto)) results.push({ name: 'X-Content-Type-Options', status: 'pass', detail: 'nosniff set.' });
        else results.push({ name: 'X-Content-Type-Options', status: 'fail', detail: 'Set to nosniff.' });

        const xfo = v('x-frame-options');
        const frameAncestors = /frame-ancestors/i.test(csp);
        if (frameAncestors) results.push({ name: 'Clickjacking protection', status: 'pass', detail: 'CSP frame-ancestors present.' });
        else if (/deny|sameorigin/i.test(xfo)) results.push({ name: 'Clickjacking protection', status: 'pass', detail: 'X-Frame-Options: ' + xfo + '.' });
        else results.push({ name: 'Clickjacking protection', status: 'fail', detail: 'Add CSP frame-ancestors or X-Frame-Options.' });

        const ref = v('referrer-policy');
        if (!ref) results.push({ name: 'Referrer-Policy', status: 'warn', detail: 'Missing — use no-referrer or strict-origin-when-cross-origin.' });
        else if (/unsafe-url/i.test(ref)) results.push({ name: 'Referrer-Policy', status: 'warn', detail: 'unsafe-url leaks full URLs.' });
        else results.push({ name: 'Referrer-Policy', status: 'pass', detail: ref });

        const perms = v('permissions-policy');
        results.push(perms
            ? { name: 'Permissions-Policy', status: 'pass', detail: 'Present.' }
            : { name: 'Permissions-Policy', status: 'warn', detail: 'Missing — restrict camera/microphone/geolocation.' });

        const coop = v('cross-origin-opener-policy');
        results.push(coop
            ? { name: 'Cross-Origin-Opener-Policy', status: 'pass', detail: coop }
            : { name: 'Cross-Origin-Opener-Policy', status: 'warn', detail: 'Consider same-origin.' });

        if (has('server') || has('x-powered-by')) {
            const leak = [v('server') && ('Server: ' + v('server')), v('x-powered-by') && ('X-Powered-By: ' + v('x-powered-by'))].filter(Boolean).join(' · ');
            results.push({ name: 'Technology disclosure', status: 'warn', detail: leak });
        } else {
            results.push({ name: 'Technology disclosure', status: 'pass', detail: 'No Server / X-Powered-By.' });
        }

        return results;
    }

    function grade(results) {
        const pts = results.reduce((s, r) => s + (r.status === 'pass' ? 1 : r.status === 'warn' ? 0.5 : 0), 0);
        const pct = pts / results.length;
        if (pct >= 0.9) return { letter: 'A', pct };
        if (pct >= 0.75) return { letter: 'B', pct };
        if (pct >= 0.6) return { letter: 'C', pct };
        if (pct >= 0.4) return { letter: 'D', pct };
        return { letter: 'F', pct };
    }

    function render() {
        const h = parseHeaders(input.value);
        if (!Object.keys(h).length) {
            output.innerHTML = '<p class="table-empty">Paste HTTP response headers (one per line).</p>';
            setStatus('Awaiting headers', 'invalid');
            return;
        }
        const results = check(h);
        const g = grade(results);
        const rows = results.map((r) => '<div class="result-item is-' + (r.status === 'pass' ? 'ok' : r.status === 'warn' ? 'warn' : 'error') + '">' +
            '<div class="result-title"><span class="hdr-dot ' + r.status + '"></span>' + esc(r.name) + '</div>' +
            '<div class="result-detail">' + esc(r.detail) + '</div></div>').join('');
        output.innerHTML =
            '<div class="hdr-grade hdr-grade-' + g.letter + '"><span class="hdr-grade-letter">' + g.letter + '</span><span class="hdr-grade-label">' + Math.round(g.pct * 100) + '% · ' + results.filter((r) => r.status === 'pass').length + '/' + results.length + ' passed</span></div>' +
            '<div class="result-list">' + rows + '</div>';
        const fails = results.filter((r) => r.status === 'fail').length;
        setStatus(fails + ' critical gap' + (fails === 1 ? '' : 's'), fails ? 'invalid' : 'valid');
    }

    async function fetchHeaders() {
        const url = (urlInput && urlInput.value.trim()) || '';
        if (!url) { setStatus('Enter a URL', 'invalid'); return; }
        setStatus('Fetching…', '');
        try {
            const res = await fetch(url, { method: 'GET', mode: 'cors' });
            const lines = ['HTTP/' + (res.status ? '1.1 ' + res.status : '')];
            res.headers.forEach((value, name) => lines.push(name + ': ' + value));
            input.value = lines.join('\n');
            render();
            setStatus('Fetched ' + res.status + ' (CORS exposes limited headers)', 'repaired');
        } catch (e) {
            setStatus('Fetch blocked: ' + e.message, 'invalid');
        }
    }

    if (runBtn) runBtn.addEventListener('click', render);
    if (fetchBtn) fetchBtn.addEventListener('click', fetchHeaders);
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    input.addEventListener('input', render);
    render();
});
