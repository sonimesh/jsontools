document.addEventListener('DOMContentLoaded', () => {
    const urlEl = document.getElementById('rc-url');
    const serverEl = document.getElementById('rc-server');
    const pasteEl = document.getElementById('rc-paste');
    const followBtn = document.getElementById('btn-rc-follow');
    const analyzeBtn = document.getElementById('btn-rc-analyze');
    const clearBtn = document.getElementById('btn-rc-clear');
    const statusEl = document.getElementById('rc-status');
    const output = document.getElementById('rc-output');
    if (!urlEl || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s == null ? '' : s));
    const isHttp = (u) => /^https?:\/\//i.test(String(u || '').trim());
    const HOSTED_API = 'https://devtools-gamma.vercel.app';

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function statusClass(code) {
        if (!code) return 'rc-unknown';
        if (code >= 200 && code < 300) return 'rc-2xx';
        if (code >= 300 && code < 400) return 'rc-3xx';
        if (code >= 400 && code < 500) return 'rc-4xx';
        return 'rc-5xx';
    }

    function normalizeItem(item) {
        if (typeof item === 'string') return { url: item, status: null, location: null };
        if (!item || typeof item !== 'object') throw new Error('Invalid chain entry');
        const url = item.url || item.from || item.request || item.address || '';
        const status = Number(item.status || item.statusCode || item.code) || null;
        let location = item.location || item.to || item.redirect || item.target || null;
        if (location && typeof location === 'object') location = location.url || location.href || null;
        return { url: String(url), status: status, statusText: item.statusText || '', location: location ? String(location) : null, elapsedMs: item.elapsedMs || item.time || null };
    }

    function parsePaste(text) {
        const trimmed = String(text || '').trim();
        if (!trimmed) throw new Error('Nothing to analyze');
        if (trimmed.charAt(0) === '[' || trimmed.charAt(0) === '{') {
            let data;
            try { data = JSON.parse(trimmed); } catch (e) { throw new Error('Invalid JSON: ' + e.message); }
            const arr = Array.isArray(data) ? data : (Array.isArray(data.chain) ? data.chain : null);
            if (!arr) throw new Error('JSON must be an array or an object with a "chain" array');
            return arr.map(normalizeItem);
        }
        const chain = [];
        let pending = null;
        trimmed.split(/\r?\n/).forEach((raw) => {
            const line = raw.trim();
            if (!line || line.charAt(0) === '#') return;
            let m;
            if ((m = line.match(/^HTTP\/[\d.]+\s+(\d{3})\s*(.*)$/i))) {
                if (pending && pending.location) chain.push(pending);
                pending = { url: '', status: Number(m[1]), statusText: m[2] || '', location: null };
                return;
            }
            if (pending && (m = line.match(/^location:\s*(\S+)/i))) {
                pending.location = m[1];
                chain.push(pending);
                pending = null;
                return;
            }
            if ((m = line.match(/^(\d{3})\s+(\S+)(?:\s*(?:->|→)\s*(\S+))?$/))) {
                chain.push({ url: m[2], status: Number(m[1]), statusText: '', location: m[3] || null });
                return;
            }
            if ((m = line.match(/^(\S+)\s*(?:->|→)\s*(\S+)$/))) {
                chain.push({ url: m[1], status: null, statusText: '', location: m[2] });
                return;
            }
            if ((m = line.match(/^(\S+)$/))) {
                chain.push({ url: m[1], status: null, statusText: '', location: null });
                return;
            }
            throw new Error('Unrecognized line: ' + line);
        });
        if (pending) chain.push(pending);
        if (!chain.length) throw new Error('No redirect steps found');
        return chain;
    }

    function link(chain) {
        let prev = null;
        chain.forEach((node) => {
            if (!node.url && prev && prev.location) node.url = prev.location;
            if (!node.location && chain[chain.indexOf(node) + 1]) node.location = chain[chain.indexOf(node) + 1].url;
            prev = node;
        });
        return chain;
    }

    function render(chain, source) {
        chain = link(chain);
        const withUrl = chain.filter((n) => n.url);
        if (!withUrl.length) {
            output.innerHTML = '<div class="result-item is-error">No URLs found in the chain.</div>';
            setStatus('No URLs', 'invalid');
            return;
        }

        const errors = [];
        const warned = new Set();
        let hops = 0;
        chain.forEach((n) => { if (n.location) hops++; });
        chain.forEach((n) => {
            if (n.url && !isHttp(n.url)) { const k = 'bad:' + n.url; if (!warned.has(k)) { warned.add(k); errors.push('Not an http(s) URL: ' + n.url); } }
            if (n.location && !isHttp(n.location)) { const k = 'bad:' + n.location; if (!warned.has(k)) { warned.add(k); errors.push('Not an http(s) URL: ' + n.location); } }
            if (n.url && n.location && /^https:/i.test(n.url) && /^http:/i.test(n.location)) {
                const k = 'down:' + n.url; if (!warned.has(k)) { warned.add(k); errors.push('HTTPS downgrade to HTTP at ' + n.url); }
            }
            if (n.url && n.location) {
                try {
                    if (new URL(n.url).origin !== new URL(n.location).origin) {
                        const k = 'cross:' + n.url; if (!warned.has(k)) { warned.add(k); errors.push('Cross-origin redirect: ' + new URL(n.url).origin + ' → ' + new URL(n.location).origin); }
                    }
                } catch (e) { /* handled by bad URL warning */ }
            }
        });

        const finalUrl = (chain[chain.length - 1] && (chain[chain.length - 1].location || chain[chain.length - 1].url)) || withUrl[withUrl.length - 1].url;
        const lastStatus = chain[chain.length - 1].status;

        let html = '<div class="rc-summary">';
        html += '<div class="rc-summary-row"><span class="cert-label">Source</span><span>' + esc(source || 'capture') + '</span></div>';
        html += '<div class="rc-summary-row"><span class="cert-label">Redirects</span><span>' + hops + ' hop(s)</span></div>';
        html += '<div class="rc-summary-row"><span class="cert-label">Final URL</span><span class="cert-mono">' + esc(finalUrl) + '</span></div>';
        html += '<div class="rc-summary-row"><span class="cert-label">Final status</span><span class="rc-status ' + statusClass(lastStatus) + '">' + (lastStatus || '?') + '</span></div>';
        html += '</div>';

        if (errors.length) {
            html += '<div class="rc-issues">' + errors.map((e) => '<div class="result-item is-warn">' + esc(e) + '</div>').join('') + '</div>';
        }

        html += '<div class="rc-chain">';
        chain.forEach((n, i) => {
            html += '<div class="rc-node">';
            html += '<div class="rc-node-head"><span class="rc-index">' + (i + 1) + '</span>' +
                (n.status ? '<span class="rc-status ' + statusClass(n.status) + '">' + n.status + '</span>' : '<span class="rc-status rc-unknown">→</span>') +
                '<span class="rc-url">' + esc(n.url || '(implicit)') + '</span></div>';
            if (n.location) html += '<div class="rc-loc">→ ' + esc(n.location) + '</div>';
            if (n.elapsedMs !== null && n.elapsedMs !== undefined) html += '<div class="rc-time">' + esc(n.elapsedMs) + ' ms</div>';
            html += '</div>';
            if (i < chain.length - 1) html += '<div class="rc-arrow" aria-hidden="true">↓</div>';
        });
        html += '<div class="rc-node rc-final"><div class="rc-node-head"><span class="rc-index">' + (chain.length + 1) + '</span>' +
            '<span class="rc-status rc-final-badge">final</span><span class="rc-url">' + esc(finalUrl) + '</span></div></div>';
        html += '</div>';

        output.innerHTML = html;
        setStatus(hops + ' redirect(s) · ' + (errors.length ? errors.length + ' warning(s)' : 'clean'), errors.length ? 'invalid' : 'valid');
    }

    async function follow() {
        const target = String(urlEl.value || '').trim();
        if (!isHttp(target)) { setStatus('Enter an http(s) URL', 'invalid'); return; }
        let base = String((serverEl && serverEl.value) || '').trim().replace(/\/+$/, '');
        if (base && !isHttp(base)) { setStatus('Server URL must be http(s)', 'invalid'); return; }
        if (typeof fetch !== 'function') { setStatus('fetch() is unavailable', 'invalid'); return; }
        if (followBtn) followBtn.disabled = true;
        setStatus('Following redirects…');
        const query = '/api/redirect-chain?url=' + encodeURIComponent(target);
        const attempts = [base + query];
        if ((HOSTED_API + query) !== attempts[0]) attempts.push(HOSTED_API + query);
        let lastError = null;
        let data = null;
        for (let i = 0; i < attempts.length && !data; i++) {
            try {
                const res = await fetch(attempts[i]);
                let parsed;
                try { parsed = await res.json(); }
                catch (parseErr) {
                    throw new Error('Redirect API not found (HTTP ' + res.status + ') on ' + attempts[i]);
                }
                if (!res.ok) throw new Error(parsed.error || ('HTTP ' + res.status));
                data = parsed;
            } catch (e) {
                lastError = e;
            }
        }
        try {
            if (data) {
                const chain = Array.isArray(data.chain) ? data.chain.map(normalizeItem) : [];
                if (!chain.length) throw new Error('Server returned an empty chain');
                render(chain, 'live · ' + target);
            } else {
                throw lastError || new Error('Redirect API not found');
            }
        } catch (e) {
            setStatus('Follow failed', 'invalid');
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>' +
                '<div class="cert-hint muted">Live following tries your Server URL first, then the hosted API on <code>devtools-gamma.vercel.app</code>. Run <code>node server.js</code> for local same-origin use, or paste a capture below.</div>';
        } finally {
            if (followBtn) followBtn.disabled = false;
        }
    }

    function analyze() {
        try {
            const chain = parsePaste(pasteEl.value);
            render(chain, 'paste');
        } catch (e) {
            setStatus('Analyze failed', 'invalid');
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>';
        }
    }

    followBtn.addEventListener('click', follow);
    analyzeBtn.addEventListener('click', analyze);
    clearBtn.addEventListener('click', () => {
        if (pasteEl) pasteEl.value = '';
        output.innerHTML = '<p class="table-empty">Follow a URL through the server or paste a redirect capture.</p>';
        setStatus('Ready');
    });
    urlEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); follow(); } });
});
