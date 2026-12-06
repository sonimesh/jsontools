document.addEventListener('DOMContentLoaded', () => {
    const baseInput = document.getElementById('jmg-base');
    const patchInput = document.getElementById('jmg-patch');
    const modeSelect = document.getElementById('jmg-mode');
    const output = document.getElementById('jmg-output');
    const statusEl = document.getElementById('jmg-status');
    const runBtn = document.getElementById('btn-jmg-run');
    const clearBtn = document.getElementById('btn-jmg-clear');
    const copyBtn = document.getElementById('btn-jmg-copy');
    if (!baseInput || !patchInput || !modeSelect || !output || !statusEl || !runBtn) return;

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    let lastResult = null;

    function run() {
        const base = JSONCore.parseJson(baseInput.value);
        if (base.error) {
            output.innerHTML = '<p class="table-empty">Base JSON is invalid: ' + escapeHtml(base.error) + '</p>';
            setStatus('Invalid base', 'invalid');
            return;
        }
        const second = JSONCore.parseJson(patchInput.value);
        if (second.error) {
            output.innerHTML = '<p class="table-empty">Second document is invalid: ' + escapeHtml(second.error) + '</p>';
            setStatus('Invalid input', 'invalid');
            return;
        }

        const applyMode = modeSelect.value === 'apply';
        lastResult = applyMode
            ? JSONCore.applyMergePatch(base.value, second.value)
            : JSONCore.generateMergePatch(base.value, second.value);

        const label = applyMode ? 'Patched document' : 'RFC 7396 merge patch';
        output.innerHTML = '<p class="field-label" style="margin:0 0 6px">' + label + '</p>' +
            '<pre class="code-viewer" style="max-height:420px">' +
            escapeHtml(JSON.stringify(lastResult, null, 2)) + '</pre>';
        setStatus(applyMode ? 'Patch applied' : 'Patch generated', 'valid');
    }

    runBtn.addEventListener('click', run);

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            if (lastResult === null) {
                setStatus('Nothing to copy', 'invalid');
                return;
            }
            UIUtils.copyToClipboard(JSON.stringify(lastResult, null, 2), copyBtn);
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            baseInput.value = '';
            patchInput.value = '';
            lastResult = null;
            output.innerHTML = '<p class="table-empty">Apply or compute an RFC 7396 merge patch.</p>';
            setStatus('Awaiting Input', '');
            baseInput.focus();
        });
    }

    [baseInput, patchInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                run();
            }
        });
    });
});
