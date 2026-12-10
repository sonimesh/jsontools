document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('chain-input');
    const runBtn = document.getElementById('btn-chain-run');
    const clearBtn = document.getElementById('btn-chain-clear');
    const statusEl = document.getElementById('chain-status');
    const output = document.getElementById('chain-output');
    if (!input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function badge(ok, text) {
        const cls = ok === true ? 'valid' : ok === false ? 'invalid' : 'repaired';
        return '<span class="status-badge status-' + cls + '">' + esc(text) + '</span>';
    }

    async function run() {
        const text = input.value.trim();
        if (!text) {
            output.innerHTML = '<p class="table-empty">Paste the full certificate chain (leaf first or any order).</p>';
            setStatus('Awaiting chain');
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
        if (runBtn) runBtn.disabled = true;
        setStatus('Verifying ' + certs.length + ' certificate(s)…');

        const subtle = (window.crypto && window.crypto.subtle) || null;
        let result;
        try {
            result = await X509Engine.verifyChain(certs, subtle);
        } catch (e) {
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>';
            setStatus('Verification failed', 'invalid');
            if (runBtn) runBtn.disabled = false;
            return;
        }

        let html = '<div class="chain-list">';
        result.ordered.forEach((cert, i) => {
            const link = result.links[i];
            const primary = cert.subject.find((a) => a.name === 'CN');
            const title = primary ? primary.value : cert.subjectString;
            const role = i === 0 ? 'Leaf' : (i === result.ordered.length - 1 && cert.selfIssued ? 'Root' : 'Intermediate');

            html += '<div class="chain-node">';
            html += '<div class="chain-head"><span class="chain-index">' + (i + 1) + '</span>' +
                '<span class="chain-role">' + role + '</span>' +
                '<span class="chain-name">' + esc(title) + '</span>';
            if (link) {
                html += badge(link.signatureValid, link.signatureValid === true ? 'signature verified' :
                    link.signatureValid === false ? 'signature invalid' : 'signature unknown');
            }
            if (cert.expired) html += badge(false, 'expired');
            html += '</div>';

            html += '<div class="chain-meta"><span class="cert-label">Subject</span><span>' + esc(cert.subjectString) + '</span></div>';
            html += '<div class="chain-meta"><span class="cert-label">Issuer</span><span>' + esc(cert.issuerString) + '</span></div>';
            if (link) {
                if (!link.selfSigned) {
                    html += '<div class="chain-meta"><span class="cert-label">Issuer cert</span><span>' + esc(link.issuer || '—') +
                        ' ' + (link.nameMatch ? badge(true, 'name match') : badge(false, 'name mismatch')) + '</span></div>';
                }
                html += '<div class="chain-meta"><span class="cert-label">Issuer CA</span><span>' +
                    (link.issuerCA ? 'yes' : 'no') + (link.issuerHasKeyCertSign ? '' : ' · no keyCertSign') +
                    (link.keyIdMatch === false ? ' · AKI/SKI mismatch' : '') + '</span></div>';
                if (link.reason) html += '<div class="chain-reason">' + esc(link.reason) + '</div>';
            }
            html += '</div>';
        });
        html += '</div>';

        output.innerHTML = html;
        const hasInvalid = result.links.some((l) => l.signatureValid === false);
        const hasUnknown = result.links.some((l) => l.signatureValid === null);
        if (result.complete) setStatus('Chain verified (' + result.ordered.length + ')', 'valid');
        else if (hasInvalid) setStatus('Chain has problems', 'invalid');
        else if (hasUnknown) setStatus('Incomplete chain', 'repaired');
        else setStatus('Chain has problems', 'invalid');
        if (runBtn) runBtn.disabled = false;
    }

    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Paste the full certificate chain (leaf first or any order).</p>';
            setStatus('Awaiting chain');
        });
    }
    run();
});
