// JWT Creator — builds and signs a JSON Web Token entirely client-side using
// the browser's built-in Web Crypto API. No network requests, no CDN, no
// third-party services: the header, payload, and secret never leave the page.
document.addEventListener('DOMContentLoaded', () => {
    const headerInput = document.getElementById('jwt-create-header');
    const payloadInput = document.getElementById('jwt-create-payload');
    const algSelect = document.getElementById('jwt-create-alg');
    const secretInput = document.getElementById('jwt-create-secret');
    const generateBtn = document.getElementById('btn-jwt-create');
    const clearBtn = document.getElementById('btn-jwt-create-clear');
    const copyBtn = document.getElementById('btn-jwt-create-copy');
    const outputEl = document.getElementById('jwt-create-output');
    const statusEl = document.getElementById('jwt-create-status');
    if (!headerInput || !payloadInput || !algSelect || !generateBtn || !outputEl) return;

    // Capture browser globals used after an await: some DOM test environments
    // resume async continuations without access to window globals.
    const encodeBase64 = typeof btoa === 'function' ? btoa : null;
    const ByteArray = typeof Uint8Array !== 'undefined' ? Uint8Array : null;

    const HASHES = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function bytesToB64url(bytes) {
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return encodeBase64(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function strToB64url(str) {
        return bytesToB64url(new TextEncoder().encode(str));
    }

    function parseEditor(el, label) {
        let value;
        try {
            value = JSON.parse(el.value);
        } catch (e) {
            setStatus(label + ' is not valid JSON', 'invalid');
            return null;
        }
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            setStatus(label + ' must be a JSON object', 'invalid');
            return null;
        }
        return value;
    }

    async function generate() {
        const header = parseEditor(headerInput, 'Header');
        if (!header) return;
        const payload = parseEditor(payloadInput, 'Payload');
        if (!payload) return;

        const alg = algSelect.value;
        header.alg = alg;
        if (typeof header.typ === 'undefined') header.typ = 'JWT';
        headerInput.value = JSON.stringify(header, null, 2);

        let signingInput;
        try {
            signingInput = strToB64url(JSON.stringify(header)) + '.' + strToB64url(JSON.stringify(payload));
        } catch (e) {
            setStatus('Unable to encode token', 'invalid');
            return;
        }

        if (alg === 'none') {
            outputEl.textContent = signingInput + '.';
            setStatus('Created (unsigned)', 'repaired');
            return;
        }

        const secret = secretInput ? secretInput.value : '';
        if (!secret) {
            setStatus('Enter a secret to sign', 'invalid');
            return;
        }

        const subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
        if (!subtle || typeof TextEncoder === 'undefined' || !encodeBase64 || !ByteArray) {
            setStatus('Crypto unavailable', 'invalid');
            return;
        }

        try {
            const enc = new TextEncoder();
            const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: HASHES[alg] }, false, ['sign']);
            const sigBuf = await subtle.sign('HMAC', key, enc.encode(signingInput));
            outputEl.textContent = signingInput + '.' + bytesToB64url(new ByteArray(sigBuf));
            setStatus('Created (signed)', 'valid');
        } catch (e) {
            setStatus('Signing failed', 'invalid');
        }
    }

    function syncAlgToHeader() {
        const alg = algSelect.value;
        if (secretInput) {
            secretInput.disabled = alg === 'none';
            secretInput.placeholder = alg === 'none'
                ? 'Unsigned tokens need no secret'
                : 'Secret (required for ' + alg + ')';
        }
        try {
            const header = JSON.parse(headerInput.value);
            if (header && typeof header === 'object' && !Array.isArray(header)) {
                header.alg = alg;
                headerInput.value = JSON.stringify(header, null, 2);
            }
        } catch (e) { /* leave a malformed editor untouched */ }
    }

    algSelect.addEventListener('change', syncAlgToHeader);

    generateBtn.addEventListener('click', generate);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            outputEl.textContent = '—';
            if (secretInput) secretInput.value = '';
            setStatus('Awaiting Input');
        });
    }

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            const token = outputEl.textContent.trim();
            if (token && token !== '—') UIUtils.copyToClipboard(token, copyBtn);
        });
    }

    syncAlgToHeader();
    setStatus('Awaiting Input');
});
