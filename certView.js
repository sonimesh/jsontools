/* certView.js - shared certificate rendering helpers (requires x509Engine.js). */
(function (global) {
    'use strict';

    function fmt(date) {
        return global.X509Engine ? global.X509Engine.formatDate(date) : String(date);
    }

    function certIssues(cert, now) {
        const issues = [];
        const current = now ? new Date(now) : new Date();
        if (cert.expired) {
            issues.push({ level: 'error', msg: 'Expired on ' + fmt(cert.notAfterDate) });
        } else if (cert.notYetValid) {
            issues.push({ level: 'error', msg: 'Not valid until ' + fmt(cert.notBeforeDate) });
        } else if (cert.daysRemaining !== null && cert.daysRemaining <= 30) {
            issues.push({ level: 'warn', msg: 'Expires in ' + cert.daysRemaining + ' day(s) (' + fmt(cert.notAfterDate) + ')' });
        } else if (cert.daysRemaining !== null && cert.daysRemaining <= 90) {
            issues.push({ level: 'info', msg: 'Expires in ' + cert.daysRemaining + ' day(s)' });
        }
        if (/^md5/i.test(cert.signatureAlgorithm) || /^sha1/i.test(cert.signatureAlgorithm)) {
            issues.push({ level: 'error', msg: 'Weak signature algorithm: ' + cert.signatureAlgorithm });
        }
        if (cert.spki.keyType === 'RSA' && cert.spki.keyBits && cert.spki.keyBits < 2048) {
            issues.push({ level: 'warn', msg: 'Weak RSA key (' + cert.spki.keyBits + ' bits); use 2048+.' });
        }
        if (cert.selfIssued) issues.push({ level: 'info', msg: 'Self-signed certificate.' });
        if (cert.isCA && cert.keyUsage.length && cert.keyUsage.indexOf('keyCertSign') === -1) {
            issues.push({ level: 'warn', msg: 'CA certificate does not assert keyCertSign.' });
        }
        if (cert.version < 3) issues.push({ level: 'warn', msg: 'Legacy X.509 version ' + cert.version + ' (v3 expected).' });
        void current;
        return issues;
    }

    function extBadge(ok, label) {
        const cls = ok === true ? 'valid' : ok === false ? 'invalid' : 'repaired';
        return '<span class="status-badge status-' + cls + '">' + label + '</span>';
    }

    function chips(list, cls) {
        if (!list || !list.length) return '<span class="muted">none</span>';
        return '<div class="' + (cls || 'cert-chips') + '">' + list.map(function (v) {
            return '<span class="cert-chip">' + v + '</span>';
        }).join('') + '</div>';
    }

    function renderCertCard(cert, esc, options) {
        const opts = options || {};
        const now = opts.now;
        const issues = certIssues(cert, now);
        const primary = cert.subject.find(function (a) { return a.name === 'CN'; });
        const title = primary ? primary.value : cert.subjectString;
        const state = cert.expired ? 'invalid' : (issues.some(function (i) { return i.level === 'error'; }) ? 'invalid' : 'valid');
        const stateLabel = cert.expired ? 'Expired' : (state === 'valid' ? 'Valid' : 'Issues');

        const sans = cert.sans.map(function (s) { return s.type + ': ' + s.value; });
        const usage = cert.keyUsage.slice();
        if (cert.extKeyUsage.length) usage.push.apply(usage, cert.extKeyUsage);

        let html = '<div class="cert-card">';
        html += '<div class="cert-card-head"><span class="cert-card-title">' + esc(title) +
            '</span><span class="status-badge status-' + state + '">' + stateLabel + '</span></div>';
        html += '<div class="cert-grid">';
        html += '<div class="cert-field"><span class="cert-label">Subject</span><span class="cert-value">' + esc(cert.subjectString || '—') + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Issuer</span><span class="cert-value">' + esc(cert.issuerString || '—') + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Serial</span><span class="cert-value cert-mono">' + esc(cert.serial) + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Version</span><span class="cert-value">v' + cert.version + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Not before</span><span class="cert-value">' + esc(fmt(cert.notBeforeDate)) + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Not after</span><span class="cert-value">' + esc(fmt(cert.notAfterDate)) +
            (cert.daysRemaining !== null ? ' <span class="muted">(' + cert.daysRemaining + 'd)</span>' : '') + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Public key</span><span class="cert-value">' +
            esc(cert.spki.keyType + (cert.spki.curve ? ' ' + cert.spki.curve : '') + (cert.spki.keyBits ? ' · ' + cert.spki.keyBits + ' bits' : '')) + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">Signature</span><span class="cert-value cert-mono">' + esc(cert.signatureAlgorithm) + '</span></div>';
        html += '<div class="cert-field"><span class="cert-label">CA</span><span class="cert-value">' +
            (cert.isCA ? 'yes' + (cert.pathLen !== null ? ' (pathLen ' + cert.pathLen + ')' : '') : 'no') + '</span></div>';
        html += '</div>';

        if (sans.length) html += '<div class="cert-section"><span class="cert-label">Subject Alt Names</span>' + chips(sans.map(esc)) + '</div>';
        if (usage.length) html += '<div class="cert-section"><span class="cert-label">Usage</span>' + chips(usage.map(esc)) + '</div>';

        if (issues.length) {
            html += '<div class="cert-issues">' + issues.map(function (i) {
                const lv = i.level === 'warn' ? 'warn' : i.level === 'error' ? 'error' : 'info';
                return '<div class="result-item is-' + lv + '">' + esc(i.msg) + '</div>';
            }).join('') + '</div>';
        }

        html += '<div class="cert-fp"><span class="cert-label">SHA-256</span><code class="cert-mono">' +
            (global.X509Engine ? global.X509Engine.hexColon(cert.fingerprint256) : cert.fingerprint256) + '</code></div>';
        html += '</div>';
        return html;
    }

    const api = {
        fmt: fmt,
        certIssues: certIssues,
        chips: chips,
        extBadge: extBadge,
        renderCertCard: renderCertCard
    };
    global.CertView = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
