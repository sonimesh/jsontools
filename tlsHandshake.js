document.addEventListener('DOMContentLoaded', () => {
    const hostEl = document.getElementById('tls-host');
    const portEl = document.getElementById('tls-port');
    const serverEl = document.getElementById('tls-server');
    const pasteEl = document.getElementById('tls-paste');
    const fetchBtn = document.getElementById('btn-tls-fetch');
    const analyzeBtn = document.getElementById('btn-tls-analyze');
    const clearBtn = document.getElementById('btn-tls-clear');
    const statusEl = document.getElementById('tls-status');
    const output = document.getElementById('tls-output');
    if (!hostEl || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    async function render(data) {
        if (!data || !Array.isArray(data.certificates) || !data.certificates.length) {
            output.innerHTML = '<div class="result-item is-error">No certificates in the response.</div>';
            setStatus('No certificate', 'invalid');
            return;
        }
        let certs;
        try {
            certs = X509Engine.inspectPem(data.certificates.join('\n'));
        } catch (e) {
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>';
            setStatus('Parse failed', 'invalid');
            return;
        }

        let html = '<div class="tls-summary">';
        html += '<div class="tls-summary-row"><span class="cert-label">Host</span><span class="cert-mono">' +
            esc((data.host || hostEl.value) + ':' + (data.port || portEl.value || 443)) + '</span></div>';
        if (data.protocol) html += '<div class="tls-summary-row"><span class="cert-label">Protocol</span><span>' + esc(data.protocol) + '</span></div>';
        if (data.cipher) {
            const cipher = typeof data.cipher === 'string' ? data.cipher : (data.cipher.name || '') +
                (data.cipher.version ? ' (' + data.cipher.version + ')' : '');
            html += '<div class="tls-summary-row"><span class="cert-label">Cipher</span><span class="cert-mono">' + esc(cipher) + '</span></div>';
        }
        if (data.alpnProtocol !== undefined && data.alpnProtocol !== null) {
            html += '<div class="tls-summary-row"><span class="cert-label">ALPN</span><span>' + esc(data.alpnProtocol || 'none') + '</span></div>';
        }
        if (data.authorized !== undefined) {
            html += '<div class="tls-summary-row"><span class="cert-label">TLS trust</span><span>' +
                (data.authorized ? '<span class="status-badge status-valid">trusted</span>' :
                    '<span class="status-badge status-invalid">untrusted</span>') + '</span></div>';
        }
        html += '</div>';

        if (data.authorized === false && data.authorizationError) {
            html += '<div class="result-item is-error">Certificate not trusted: ' + esc(data.authorizationError) +
                ' (inspection still works).</div>';
        }

        certs.forEach((cert) => { html += CertView.renderCertCard(cert, esc); });
        output.innerHTML = html;

        const subtle = (window.crypto && window.crypto.subtle) || null;
        try {
            const result = await X509Engine.verifyChain(certs, subtle);
            const verdict = document.createElement('div');
            verdict.className = 'result-item is-' + (result.complete ? 'ok' : 'warn');
            verdict.textContent = result.complete ? 'Presented chain verifies against the supplied certificates.' :
                'Chain could not be fully verified with the presented certificates (the trust anchor may not be sent).';
            output.appendChild(verdict);
        } catch (e) { /* chain verification is best-effort */ }

        const expired = certs.filter((c) => c.expired).length;
        if (expired) setStatus(certs.length + ' cert(s) • expired', 'invalid');
        else setStatus(certs.length + ' cert(s) parsed', 'valid');
    }

    const HOSTED_API = 'https://devtools-gamma.vercel.app';
    const store = (typeof StateStore !== 'undefined' && StateStore) ? StateStore : null;

    async function fetchCert() {
        const host = String(hostEl.value || '').trim();
        const port = String(portEl.value || '443').trim() || '443';
        if (!host) { setStatus('Enter a host', 'invalid'); return; }
        if (!/^\d+$/.test(port)) { setStatus('Port must be numeric', 'invalid'); return; }
        if (typeof fetch !== 'function') { setStatus('fetch() is unavailable', 'invalid'); return; }
        const base = String(serverEl.value || '').trim().replace(/\/+$/, '');
        const query = '/api/tls-cert?host=' + encodeURIComponent(host) + '&port=' + encodeURIComponent(port);
        const attempts = [base + query];
        if ((HOSTED_API + query) !== attempts[0]) attempts.push(HOSTED_API + query);
        if (fetchBtn) fetchBtn.disabled = true;
        setStatus('Connecting to ' + host + ':' + port + '…');

        let lastError = null;
        let data = null;
        for (let i = 0; i < attempts.length && !data; i++) {
            try {
                const res = await fetch(attempts[i]);
                const text = await res.text();
                let parsed;
                try { parsed = JSON.parse(text); }
                catch (e) {
                    throw new Error('Endpoint did not return JSON (is server.js running?). HTTP ' + res.status);
                }
                if (!res.ok) throw new Error(parsed.error || ('HTTP ' + res.status));
                data = parsed;
            } catch (e) {
                lastError = e;
            }
        }

        try {
            if (data) {
                await render(data);
                setStatus('Handshake captured', 'valid');
                if (store) store.set('tls:' + host + ':' + port, { data: data, savedAt: Date.now() });
                return;
            }
            // Backend missing entirely (static hosting / API removed): fall back
            // to the last cached handshake. Genuine connection errors are shown
            // as-is so a down host is never masked by a stale certificate.
            const noBackend = lastError && /did not return JSON|HTTP 404/.test(lastError.message);
            if (noBackend && store) {
                const cached = await store.get('tls:' + host + ':' + port);
                if (cached && cached.data) {
                    await render(cached.data);
                    setStatus('Cached handshake (may be stale)', 'repaired');
                    return;
                }
            }
            throw lastError || new Error('Fetch failed');
        } catch (e) {
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>' +
                '<div class="cert-hint muted">Live TLS needs the optional Node server: run <code>node server.js</code> and serve this page from it, ' +
                'or set the Server URL above to a running instance. On static hosting, paste a JSON response instead.</div>';
            setStatus('Fetch failed', 'invalid');
        } finally {
            if (fetchBtn) fetchBtn.disabled = false;
        }
    }

    async function analyzePaste() {
        const text = pasteEl ? pasteEl.value.trim() : '';
        if (!text) { setStatus('Paste a JSON response first', 'invalid'); return; }
        let data;
        try { data = JSON.parse(text); }
        catch (e) {
            output.innerHTML = '<div class="result-item is-error">Invalid JSON: ' + esc(e.message) + '</div>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }
        await render(data);
    }

    if (fetchBtn) fetchBtn.addEventListener('click', fetchCert);
    if (analyzeBtn) analyzeBtn.addEventListener('click', analyzePaste);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            hostEl.value = '';
            if (pasteEl) pasteEl.value = '';
            output.innerHTML = '<p class="table-empty">Capture a TLS handshake to inspect the certificate chain.</p>';
            setStatus('Ready');
        });
    }
    hostEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); fetchCert(); }
    });
});
