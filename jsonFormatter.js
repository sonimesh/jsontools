// JSON Formatter Tool
document.addEventListener('DOMContentLoaded', () => {
    const inputArea = document.getElementById('format-input');
    const outputArea = document.getElementById('format-output');
    const btnFormat = document.getElementById('btn-format');
    const btnMinify = document.getElementById('btn-minify');
    const btnClear = document.getElementById('btn-format-clear');
    const btnCopy = document.getElementById('btn-format-copy');
    const indentSelect = document.getElementById('format-indent');

    function processJSON(minify = false) {
        const rawJson = inputArea.value.trim();
        if (!rawJson) {
            UIUtils.updateStatus('format-status', 'Awaiting Input', '');
            outputArea.innerHTML = '<code></code>';
            return;
        }

        try {
            const parsed = JSON.parse(rawJson);
            
            if (minify) {
                const minified = JSON.stringify(parsed);
                if (minified.length > 100000) {
                    outputArea.innerHTML = `<code><!-- Content too large for syntax highlighting -->\n${minified.replace(/</g, '&lt;')}</code>`;
                } else {
                    outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(minified)}</code>`;
                }
                UIUtils.updateStatus('format-status', 'Minified', 'valid');
            } else {
                let space = indentSelect.value === 'tab' ? '\t' : parseInt(indentSelect.value);
                const formatted = JSON.stringify(parsed, null, space);
                if (formatted.length > 100000) {
                    outputArea.innerHTML = `<code><!-- Content too large for syntax highlighting -->\n${formatted.replace(/</g, '&lt;')}</code>`;
                    UIUtils.updateStatus('format-status', 'Formatted (Highlight Bypassed)', 'valid');
                } else {
                    outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(formatted)}</code>`;
                    UIUtils.updateStatus('format-status', 'Formatted', 'valid');
                }
            }
        } catch (e) {
            outputArea.innerHTML = `<code><span class="json-null">Error: Invalid JSON</span>\n${e.message}</code>`;
            UIUtils.updateStatus('format-status', 'Invalid JSON', 'invalid');
        }
    }

    btnFormat.addEventListener('click', () => processJSON(false));
    btnMinify.addEventListener('click', () => processJSON(true));

    btnClear.addEventListener('click', () => {
        inputArea.value = '';
        outputArea.innerHTML = '<code></code>';
        UIUtils.updateStatus('format-status', 'Awaiting Input', '');
    });

    btnCopy.addEventListener('click', () => {
        // Strip HTML tags for copying
        const dummy = document.createElement('div');
        dummy.innerHTML = outputArea.innerHTML;
        UIUtils.copyToClipboard(dummy.textContent || dummy.innerText || '', btnCopy);
    });
});
