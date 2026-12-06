document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('jmp-input');
    const exprInput = document.getElementById('jmp-expr');
    const output = document.getElementById('jmp-output');
    const statusEl = document.getElementById('jmp-status');
    const runBtn = document.getElementById('btn-jmp-run');
    const clearBtn = document.getElementById('btn-jmp-clear');
    if (!input || !exprInput || !output || !statusEl || !runBtn) return;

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

    function run() {
        const parsed = JSONCore.parseJson(input.value);
        if (parsed.error) {
            output.innerHTML = '<p class="table-empty">Invalid JSON: ' + escapeHtml(parsed.error) + '</p>';
            setStatus('Invalid JSON', 'invalid');
            return;
        }

        const expression = exprInput.value.trim() || '@';
        let result;
        try {
            result = window.JmesPathEngine.search(parsed.value, expression);
        } catch (err) {
            output.innerHTML = '<p class="table-empty">' + escapeHtml(err.message) + '</p>';
            setStatus('Invalid expression', 'invalid');
            return;
        }

        output.innerHTML = '<pre class="code-viewer" style="max-height:420px">' +
            escapeHtml(JSON.stringify(result, null, 2)) + '</pre>';
        setStatus(JSONCore.getType(result), 'valid');
    }

    runBtn.addEventListener('click', run);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            exprInput.value = '@';
            output.innerHTML = '<p class="table-empty">Evaluate a JMESPath expression.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    exprInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            run();
        }
    });
    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            run();
        }
    });
});
