document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('cert-input');
    const inspectBtn = document.getElementById('btn-cert-inspect');
    const clearBtn = document.getElementById('btn-cert-clear');
    const statusEl = document.getElementById('cert-status');
    const output = document.getElementById('cert-output');
    if (!input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function run() {
        const text = input.value.trim();
        if (!text) {
            output.innerHTML = '<p class="table-empty">Paste one or more PEM certificates (or raw base64 DER).</p>';
            setStatus('Awaiting input');
            return;
        }
        let certs;
        try {
            certs = X509Engine.inspectPem(text);
        } catch (e) {
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>';
            setStatus('Parse failed', 'invalid');
            return;
        }
        if (!certs.length) {
            output.innerHTML = '<div class="result-item is-error">No certificate blocks found.</div>';
            setStatus('No certificate', 'invalid');
            return;
        }
        let html = '';
        certs.forEach((cert) => {
            html += CertView.renderCertCard(cert, esc);
        });
        output.innerHTML = html;
        const expired = certs.filter((c) => c.expired).length;
        const expiring = certs.filter((c) => !c.expired && c.daysRemaining !== null && c.daysRemaining <= 30).length;
        if (expired) setStatus(certs.length + ' cert(s) • ' + expired + ' expired', 'invalid');
        else if (expiring) setStatus(certs.length + ' cert(s) • ' + expiring + ' expiring soon', 'repaired');
        else setStatus(certs.length + ' cert(s) parsed', 'valid');
    }

    if (inspectBtn) inspectBtn.addEventListener('click', run);
    input.addEventListener('input', run);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Paste one or more PEM certificates (or raw base64 DER).</p>';
            setStatus('Awaiting input');
        });
    }
    run();
});
