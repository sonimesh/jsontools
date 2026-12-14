document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('hash-input');
    const fileInput = document.getElementById('hash-file');
    const algSel = document.getElementById('hash-alg');
    const keyInput = document.getElementById('hash-key');
    const runBtn = document.getElementById('btn-hash-run');
    const clearBtn = document.getElementById('btn-hash-clear');
    const copyBtn = document.getElementById('btn-hash-copy');
    const output = document.getElementById('hash-output');
    const statusEl = document.getElementById('hash-status');
    if (!input || !output) return;

    let fileBytes = null;
    let fileName = '';
    let runSeq = 0;
    let bcryptBusy = false;

    const bcryptMode = document.getElementById('hash-bcrypt-mode');
    const bcryptCost = document.getElementById('hash-bcrypt-cost');
    const bcryptSalt = document.getElementById('hash-bcrypt-salt');
    const bcryptCostField = document.getElementById('hash-bcrypt-cost-field');
    const bcryptSaltLabel = document.getElementById('hash-bcrypt-salt-label');
    const bcryptFields = Array.from(document.querySelectorAll('.hash-bcrypt-field'));
    const keyField = keyInput ? keyInput.closest('.tool-field') : null;
    const fileField = fileInput ? fileInput.closest('.tool-field') : null;
    const bcryptLib = (typeof bcrypt !== 'undefined' && bcrypt && typeof bcrypt.hash === 'function') ? bcrypt : null;

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function sourceBytes() {
        if (fileBytes) return fileBytes;
        return new TextEncoder().encode(input.value);
    }

    function describeBytes() {
        if (fileBytes) return fileName + ' · ' + fileBytes.length + ' bytes';
        const n = new TextEncoder().encode(input.value).length;
        return n + ' byte' + (n === 1 ? '' : 's');
    }

    function isBcrypt() {
        return !!(algSel && algSel.value === 'bcrypt');
    }

    function isVerify() {
        return !!(bcryptMode && bcryptMode.value === 'verify');
    }

    function updateRunLabel() {
        if (!runBtn) return;
        if (bcryptBusy) { runBtn.textContent = 'Working…'; return; }
        runBtn.textContent = isBcrypt() ? (isVerify() ? 'Verify' : 'Hash') : 'Compute';
    }

    function setBusy(on) {
        bcryptBusy = on;
        if (runBtn) runBtn.disabled = on;
        updateRunLabel();
    }

    function updateBcryptUI() {
        const on = isBcrypt();
        bcryptFields.forEach((el) => el.classList.toggle('hidden', !on));
        if (keyField) keyField.classList.toggle('hidden', on);
        if (fileField) fileField.classList.toggle('hidden', on);
        if (on) {
            fileBytes = null;
            fileName = '';
            if (fileInput) fileInput.value = '';
            const verify = isVerify();
            if (bcryptCostField) bcryptCostField.classList.toggle('hidden', verify);
            if (bcryptSaltLabel) bcryptSaltLabel.textContent = verify ? 'Bcrypt hash' : 'Salt (optional)';
            if (bcryptSalt) bcryptSalt.placeholder = verify ? '$2b$10$…' : 'Auto (random) or $2b$10$…';
        }
        updateRunLabel();
    }

    function bcryptSaltValue(cost) {
        const raw = bcryptSalt ? bcryptSalt.value.trim() : '';
        if (!raw) return cost;
        if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{22}/.test(raw)) return raw;
        if (/^[./A-Za-z0-9]{22}$/.test(raw)) {
            return '$2b$' + String(cost).padStart(2, '0') + '$' + raw;
        }
        throw new Error('Salt must be 22 bcrypt chars or start with $2b$');
    }

    async function runBcrypt() {
        if (!bcryptLib) {
            output.value = '';
            setStatus('Bcrypt unavailable', 'invalid');
            return;
        }
        const seq = ++runSeq;
        const password = input.value;
        if (isVerify()) {
            const hash = bcryptSalt ? bcryptSalt.value.trim() : '';
            if (!hash) {
                output.value = '';
                setStatus('Paste a bcrypt hash to verify', 'invalid');
                return;
            }
            if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
                output.value = '';
                setStatus('Hash must be a 60-character bcrypt hash', 'invalid');
                return;
            }
            setBusy(true);
            setStatus('Verifying…', '');
            try {
                const match = await WorkerRunner.run('bcrypt', { op: 'compare', password: password, hash: hash });
                if (seq !== runSeq) return;
                const rounds = bcryptLib.getRounds(hash);
                output.value = match ? 'Match' : 'No match';
                setStatus((match ? 'Match' : 'No match') + ' · cost ' + rounds, match ? 'valid' : 'invalid');
            } catch (e) {
                if (seq !== runSeq) return;
                output.value = '';
                setStatus(e.message || 'Bcrypt error', 'invalid');
            } finally {
                if (seq === runSeq) setBusy(false);
            }
            return;
        }

        const cost = Math.max(4, Math.min(15, parseInt(bcryptCost && bcryptCost.value, 10) || 10));
        let salt;
        try {
            salt = bcryptSaltValue(cost);
        } catch (e) {
            output.value = '';
            setStatus(e.message, 'invalid');
            return;
        }
        setBusy(true);
        setStatus('Hashing… cost ' + cost, '');
        try {
            const hash = await WorkerRunner.run('bcrypt', { op: 'hash', password: password, salt: salt });
            if (seq !== runSeq) return;
            output.value = hash;
            const rounds = bcryptLib.getRounds(hash);
            const truncated = bcryptLib.truncates(password);
            setStatus('Bcrypt · cost ' + rounds + (truncated ? ' · 72-byte limit' : ''), 'valid');
        } catch (e) {
            if (seq !== runSeq) return;
            output.value = '';
            setStatus(e.message || 'Bcrypt error', 'invalid');
        } finally {
            if (seq === runSeq) setBusy(false);
        }
    }

    async function run() {
        const alg = algSel ? algSel.value : 'sha256';
        if (alg === 'bcrypt') {
            runBcrypt();
            return;
        }
        const seq = ++runSeq;
        setBusy(false);
        const bytes = sourceBytes();
        const key = keyInput ? keyInput.value : '';
        try {
            let text;
            if (alg === 'crc32') {
                text = await WorkerRunner.run('hash', { op: 'crc32', bytes: bytes });
            } else if (key) {
                text = await WorkerRunner.run('hash', { op: 'hmac', alg: alg, key: key, bytes: bytes });
            } else {
                text = await WorkerRunner.run('hash', { op: 'hash', alg: alg, bytes: bytes });
            }
            if (seq !== runSeq) return;
            output.value = text;
            setStatus(alg.toUpperCase() + (key && alg !== 'crc32' ? ' HMAC' : '') + ' · ' + describeBytes(), 'valid');
        } catch (e) {
            if (seq !== runSeq) return;
            output.value = '';
            setStatus(e.message, 'invalid');
        }
    }

    if (fileInput) fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) { fileBytes = null; fileName = ''; run(); return; }
        fileName = file.name;
        file.arrayBuffer().then((buf) => {
            fileBytes = new Uint8Array(buf);
            run();
        }).catch(() => {
            fileBytes = null;
            fileName = '';
            setStatus('Could not read file', 'invalid');
        });
    });

    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => {
        runSeq++;
        input.value = '';
        fileBytes = null;
        fileName = '';
        if (fileInput) fileInput.value = '';
        if (keyInput) keyInput.value = '';
        if (bcryptSalt) bcryptSalt.value = '';
        output.value = '';
        if (isBcrypt()) {
            setBusy(false);
            setStatus('Bcrypt ready — click ' + (isVerify() ? 'Verify' : 'Hash'), '');
        } else {
            run();
        }
        input.focus();
    });
    if (copyBtn) copyBtn.addEventListener('click', () => UIUtils.copyToClipboard(output.value, copyBtn));
    if (algSel) algSel.addEventListener('change', () => {
        updateBcryptUI();
        if (isBcrypt()) {
            runSeq++;
            setBusy(false);
            output.value = '';
            setStatus('Bcrypt ready — click ' + (isVerify() ? 'Verify' : 'Hash'), '');
        } else {
            run();
        }
    });
    if (bcryptMode) bcryptMode.addEventListener('change', () => {
        updateBcryptUI();
        runSeq++;
        setBusy(false);
        output.value = '';
        setStatus('Bcrypt ready — click ' + (isVerify() ? 'Verify' : 'Hash'), '');
    });
    if (keyInput) keyInput.addEventListener('input', () => { if (!isBcrypt()) run(); });
    [bcryptCost, bcryptSalt].forEach((el) => {
        if (!el) return;
        el.addEventListener('input', () => {
            if (!isBcrypt()) return;
            runSeq++;
            setBusy(false);
            output.value = '';
            setStatus('Bcrypt options changed — click ' + (isVerify() ? 'Verify' : 'Hash'), '');
        });
    });
    input.addEventListener('input', () => {
        if (isBcrypt()) {
            runSeq++;
            setBusy(false);
            output.value = '';
            setStatus('Bcrypt input changed — click ' + (isVerify() ? 'Verify' : 'Hash'), '');
            return;
        }
        run();
    });
    updateBcryptUI();
    run();
});
