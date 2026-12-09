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

    function run() {
        const alg = algSel ? algSel.value : 'sha256';
        const bytes = sourceBytes();
        const key = keyInput ? keyInput.value : '';
        try {
            let text;
            if (alg === 'crc32') {
                const num = CryptoHash.crc32(bytes);
                text = '0x' + num.toString(16).toUpperCase().padStart(8, '0') + '  (' + num + ')';
            } else if (key) {
                text = CryptoHash.bytesToHex(CryptoHash.hmac(alg, key, bytes));
            } else {
                text = CryptoHash.bytesToHex(CryptoHash.hash(alg, bytes));
            }
            output.value = text;
            setStatus(alg.toUpperCase() + (key && alg !== 'crc32' ? ' HMAC' : '') + ' · ' + describeBytes(), 'valid');
        } catch (e) {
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
        input.value = '';
        fileBytes = null;
        fileName = '';
        if (fileInput) fileInput.value = '';
        if (keyInput) keyInput.value = '';
        output.value = '';
        run();
        input.focus();
    });
    if (copyBtn) copyBtn.addEventListener('click', () => UIUtils.copyToClipboard(output.value, copyBtn));
    if (algSel) algSel.addEventListener('change', run);
    if (keyInput) keyInput.addEventListener('input', run);
    input.addEventListener('input', () => { if (fileBytes) { /* file mode takes precedence */ } run(); });
    run();
});
