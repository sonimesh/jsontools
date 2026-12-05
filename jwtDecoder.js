// JWT Decoder — decodes the base64url-encoded header and payload of a JSON Web
// Token and inspects its claims. JWTs are signed, not encrypted, so this tool
// reads the token contents and can optionally verify an HMAC signature.
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jwt-input');
    const secret = document.getElementById('jwt-secret');
    const verifyBtn = document.getElementById('btn-jwt-verify');
    const clearBtn = document.getElementById('btn-jwt-clear');
    const headerEl = document.getElementById('jwt-header');
    const payloadEl = document.getElementById('jwt-payload');
    const signatureEl = document.getElementById('jwt-signature');
    const claimsEl = document.getElementById('jwt-claims');
    const claimStatus = document.getElementById('jwt-claim-status');
    const statusEl = document.getElementById('jwt-status');
    if (!input || !headerEl || !payloadEl || !signatureEl || !claimsEl) return;

    let current = null; // { signingInput, signature, header }

    function b64urlToBytes(str) {
        let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
        const pad = s.length % 4;
        if (pad) s += '='.repeat(4 - pad);
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    function b64urlToString(str) {
        return new TextDecoder().decode(b64urlToBytes(str));
    }

    function formatJson(obj) {
        return JSON.stringify(obj, null, 2);
    }

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function reset(statusMsg, claimMsg) {
        headerEl.textContent = '—';
        payloadEl.textContent = '—';
        signatureEl.textContent = '—';
        claimsEl.textContent = 'Paste a token to see decoded claims.';
        if (claimStatus) {
            claimStatus.textContent = claimMsg;
            claimStatus.className = 'status-badge';
        }
        setStatus(statusMsg, statusMsg === 'Awaiting Input' ? undefined : 'invalid');
    }

    function fail(message) {
        current = null;
        reset('Invalid Token', 'Invalid');
        claimsEl.textContent = message;
        if (claimStatus) {
            claimStatus.textContent = 'Invalid';
            claimStatus.className = 'status-badge status-invalid';
        }
    }

    function formatDuration(sec) {
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        if (d > 0) return `${d}d ${h}h`;
        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m`;
        return `${sec}s`;
    }

    function renderClaims(payload) {
        if (!payload || typeof payload !== 'object') {
            claimsEl.textContent = 'Payload is not a JSON object.';
            if (claimStatus) {
                claimStatus.textContent = 'No claims';
                claimStatus.className = 'status-badge';
            }
            return;
        }

        const now = Math.floor(Date.now() / 1000);
        const rows = [];
        [['iat', 'Issued At'], ['nbf', 'Not Before'], ['exp', 'Expires']].forEach(([key, label]) => {
            if (typeof payload[key] === 'number') {
                const date = new Date(payload[key] * 1000);
                rows.push(
                    `<div class="claim-row"><span class="claim-key">${label}</span>` +
                    `<span class="claim-value">${UIUtils.escapeHtml(date.toLocaleString())}</span></div>`
                );
            }
        });

        let statusText = 'No expiry';
        let statusType = '';
        if (typeof payload.exp === 'number') {
            if (now >= payload.exp) { statusText = 'Expired'; statusType = 'invalid'; }
            else { statusText = 'Valid'; statusType = 'valid'; }
        }
        if (typeof payload.nbf === 'number' && now < payload.nbf) {
            statusText = 'Not Yet Valid';
            statusType = 'repaired';
        }
        if (claimStatus) {
            claimStatus.textContent = statusText;
            claimStatus.className = 'status-badge' + (statusType ? ' status-' + statusType : '');
        }

        if (typeof payload.exp === 'number') {
            const diff = payload.exp - now;
            const human = diff >= 0 ? `${formatDuration(diff)} remaining` : `${formatDuration(-diff)} ago`;
            rows.push(
                `<div class="claim-row"><span class="claim-key">Time</span>` +
                `<span class="claim-value">${human}</span></div>`
            );
        }

        claimsEl.innerHTML = rows.length
            ? rows.join('')
            : '<div class="claim-empty">No time-based claims (exp, iat, nbf) found.</div>';
    }

    function decode() {
        const raw = input.value.trim();
        current = null;
        if (!raw) {
            reset('Awaiting Input', 'No token');
            return;
        }

        const parts = raw.split('.');
        if (parts.length < 2) return fail('Invalid JWT: expected header.payload[.signature].');
        if (parts.length > 3) return fail('Invalid JWT: too many segments (found ' + parts.length + ').');

        let header, payload;
        try {
            header = JSON.parse(b64urlToString(parts[0]));
        } catch (e) {
            return fail('Header is not valid base64url-encoded JSON.');
        }
        try {
            payload = JSON.parse(b64urlToString(parts[1]));
        } catch (e) {
            return fail('Payload is not valid base64url-encoded JSON.');
        }

        current = {
            signingInput: parts[0] + '.' + parts[1],
            signature: parts[2] || '',
            header: header && typeof header === 'object' ? header : {}
        };

        headerEl.textContent = formatJson(header);
        payloadEl.textContent = formatJson(payload);
        signatureEl.textContent = parts[2] || '(none)';
        renderClaims(payload);
        setStatus('Decoded', 'valid');
    }

    async function verify() {
        if (!current) {
            setStatus('Decode a token first', 'invalid');
            return;
        }
        const alg = current.header && current.header.alg;
        const hashMap = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
        const hash = hashMap[alg];
        if (!hash) {
            setStatus('Unsupported alg: ' + (alg || 'none'), 'invalid');
            return;
        }
        const secretValue = secret ? secret.value : '';
        if (!secretValue) {
            setStatus('Enter a secret to verify', 'invalid');
            return;
        }
        const subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
        if (!subtle || typeof TextEncoder === 'undefined') {
            setStatus('Crypto unavailable', 'invalid');
            return;
        }
        if (!current.signature) {
            setStatus('Token has no signature', 'invalid');
            return;
        }
        try {
            const enc = new TextEncoder();
            const key = await subtle.importKey('raw', enc.encode(secretValue), { name: 'HMAC', hash }, false, ['verify']);
            const ok = await subtle.verify('HMAC', key, b64urlToBytes(current.signature), enc.encode(current.signingInput));
            setStatus(ok ? 'Signature Valid' : 'Signature Invalid', ok ? 'valid' : 'invalid');
        } catch (e) {
            setStatus('Verification failed', 'invalid');
        }
    }

    input.addEventListener('input', decode);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            if (secret) secret.value = '';
            decode();
            input.focus();
        });
    }

    if (verifyBtn) verifyBtn.addEventListener('click', verify);

    [['header', headerEl], ['payload', payloadEl], ['signature', signatureEl]].forEach(([kind, el]) => {
        const btn = document.getElementById('btn-jwt-copy-' + kind);
        if (!btn) return;
        btn.addEventListener('click', () => {
            const text = kind === 'signature' ? (current ? current.signature : '') : el.textContent;
            UIUtils.copyToClipboard(text, btn);
        });
    });

    decode();
});
