document.addEventListener('DOMContentLoaded', () => {
    const typeSel = document.getElementById('id-type');
    const countInput = document.getElementById('id-count');
    const genBtn = document.getElementById('btn-id-generate');
    const clearBtn = document.getElementById('btn-id-clear');
    const output = document.getElementById('id-output');
    const statusEl = document.getElementById('id-status');
    const validateInput = document.getElementById('id-validate');
    const validateStatus = document.getElementById('id-validate-status');
    if (!output) return;

    const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

    function randBytes(n) {
        const b = new Uint8Array(n);
        if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(b);
        else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
        return b;
    }

    function uuidV4() {
        const b = randBytes(16);
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        let h = '';
        for (let i = 0; i < 16; i++) h += b[i].toString(16).padStart(2, '0');
        return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }

    function ulid() {
        const bytes = new Uint8Array(16);
        let t = Date.now();
        for (let i = 5; i >= 0; i--) { bytes[i] = t & 0xff; t = Math.floor(t / 256); }
        bytes.set(randBytes(10), 6);
        let n = 0n;
        for (let i = 0; i < 16; i++) n = (n << 8n) | BigInt(bytes[i]);
        let out = '';
        for (let i = 0; i < 26; i++) { out = CROCK[Number(n & 31n)] + out; n >>= 5n; }
        return out;
    }

    function setStatus(el, message, type) {
        if (!el) return;
        el.textContent = message;
        el.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function generate() {
        const type = typeSel ? typeSel.value : 'uuid-v4';
        const count = Math.max(1, Math.min(100, Number(countInput && countInput.value) || 5));
        const rows = [];
        for (let i = 0; i < count; i++) {
            const id = type === 'ulid' ? ulid() : uuidV4();
            rows.push('<div class="pw-row"><code class="pw-value">' + UIUtils.escapeHtml(id) + '</code>' +
                '<button class="btn btn-icon pw-copy" data-id="' + UIUtils.escapeHtml(id) + '" title="Copy" aria-label="Copy">⧉</button></div>');
        }
        output.innerHTML = rows.join('');
        output.querySelectorAll('.pw-copy').forEach((btn) => {
            btn.addEventListener('click', () => UIUtils.copyToClipboard(btn.getAttribute('data-id'), btn));
        });
        setStatus(statusEl, count + ' ' + (type === 'ulid' ? 'ULID' : 'UUID v4') + (count === 1 ? '' : 's'), 'valid');
    }

    function validate() {
        const v = validateInput ? validateInput.value.trim() : '';
        if (!validateStatus) return;
        if (!v) { validateStatus.textContent = ''; validateStatus.className = 'status-badge'; return; }
        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRe.test(v)) {
            const version = v.charAt(14);
            const variant = v.charAt(19).toLowerCase();
            const variantName = '89ab'.indexOf(variant) !== -1 ? 'RFC 4122' : 'non-standard';
            setStatus(validateStatus, 'Valid UUID · v' + version + ' · ' + variantName, 'valid');
            return;
        }
        const ulidRe = /^[0-9A-HJKMNP-TV-Z]{26}$/;
        if (ulidRe.test(v.toUpperCase())) {
            let n = 0n;
            const up = v.toUpperCase();
            for (let i = 0; i < 10; i++) n = (n << 5n) | BigInt(CROCK.indexOf(up[i]));
            const time = Number(n);
            setStatus(validateStatus, 'Valid ULID · ' + new Date(time).toISOString(), 'valid');
            return;
        }
        setStatus(validateStatus, 'Not a valid UUID or ULID', 'invalid');
    }

    if (genBtn) genBtn.addEventListener('click', generate);
    if (clearBtn) clearBtn.addEventListener('click', () => { output.innerHTML = ''; setStatus(statusEl, 'Awaiting generation', ''); });
    if (typeSel) typeSel.addEventListener('change', generate);
    if (countInput) countInput.addEventListener('change', generate);
    if (validateInput) validateInput.addEventListener('input', validate);
    generate();
    validate();
});
