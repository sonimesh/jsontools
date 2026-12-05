document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('nl-input');
    const findingsEl = document.getElementById('nl-findings');
    const output = document.getElementById('nl-output');
    const statusEl = document.getElementById('nl-status');
    const detectBtn = document.getElementById('btn-nl-detect');
    const lfBtn = document.getElementById('btn-nl-lf');
    const crlfBtn = document.getElementById('btn-nl-crlf');
    const copyBtn = document.getElementById('btn-nl-copy');
    const clearBtn = document.getElementById('btn-nl-clear');
    const fileInput = document.getElementById('nl-file');
    if (!input || !findingsEl || !output || !statusEl || !detectBtn) return;

    let rawText = null;

    function currentText() {
        return rawText !== null ? rawText : input.value;
    }

    function applyText(text) {
        rawText = text;
        input.value = text;
    }

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function stats(text) {
        let crlf = 0;
        let lf = 0;
        let cr = 0;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            if (code === 13) {
                if (text.charCodeAt(i + 1) === 10) {
                    crlf++;
                    i++;
                } else {
                    cr++;
                }
            } else if (code === 10) {
                lf++;
            }
        }
        return {
            crlf: crlf,
            lf: lf,
            cr: cr,
            lines: text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length,
            finalNewline: /(?:\r\n|\r|\n)$/.test(text),
            lineSep: (text.match(/\u2028/g) || []).length,
            paraSep: (text.match(/\u2029/g) || []).length,
            nel: (text.match(/\u0085/g) || []).length
        };
    }

    function render(text) {
        const s = stats(text);
        const kinds = [s.crlf, s.lf, s.cr].filter((n) => n > 0).length;

        let label = 'No line endings';
        if (kinds > 1) label = 'Mixed line endings';
        else if (s.crlf > 0) label = 'CRLF (Windows)';
        else if (s.lf > 0) label = 'LF (Unix)';
        else if (s.cr > 0) label = 'CR (classic Mac)';

        const rows = [
            ['CRLF (\\r\\n)', s.crlf],
            ['LF (\\n)', s.lf],
            ['CR (\\r)', s.cr],
            ['Lines', s.lines],
            ['Final newline', s.finalNewline ? 'yes' : 'no'],
            ['U+2028 LINE SEPARATOR', s.lineSep],
            ['U+2029 PARAGRAPH SEPARATOR', s.paraSep],
            ['U+0085 NEXT LINE (NEL)', s.nel]
        ];

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (kinds > 1 ? 'is-warn' : 'is-ok') + '">' +
            '<div class="result-title">' + label + '</div>' +
            '<div class="result-detail">' + s.lines + ' line' + (s.lines === 1 ? '' : 's') + '</div></div>';
        html += '</div>';
        html += '<table class="data-table" style="margin-top:12px"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr><td>' + row[0] + '</td><td class="mono">' + row[1] + '</td></tr>';
        });
        html += '</tbody></table>';

        findingsEl.innerHTML = html;
        return { s: s, kinds: kinds, label: label };
    }

    function detect() {
        const text = currentText();
        if (!text) {
            findingsEl.innerHTML = '<p class="table-empty">Enter some text first.</p>';
            output.textContent = '';
            setStatus('Awaiting Input', '');
            return;
        }
        const result = render(text);
        output.textContent = text;
        setStatus(result.label, result.kinds > 1 ? 'repaired' : 'valid');
    }

    function convert(mode) {
        const text = currentText();
        if (!text) {
            setStatus('Awaiting Input', '');
            return;
        }
        const converted = mode === 'lf'
            ? text.replace(/\r\n?/g, '\n')
            : text.replace(/\r\n?|\n/g, '\r\n');
        applyText(converted);
        const result = render(converted);
        output.textContent = converted;
        setStatus('Converted to ' + (mode === 'lf' ? 'LF' : 'CRLF'), 'valid');
    }

    detectBtn.addEventListener('click', detect);
    if (lfBtn) lfBtn.addEventListener('click', () => convert('lf'));
    if (crlfBtn) crlfBtn.addEventListener('click', () => convert('crlf'));

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            if (output.textContent) UIUtils.copyToClipboard(output.textContent, copyBtn);
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            rawText = null;
            input.value = '';
            findingsEl.innerHTML = '<p class="table-empty">Detect line endings or convert them.</p>';
            output.textContent = '';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('input', () => {
        rawText = null;
    });

    if (fileInput) {
        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                applyText(String(reader.result));
                detect();
            };
            reader.onerror = () => setStatus('File read failed', 'invalid');
            reader.readAsText(file);
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            detect();
        }
    });
});
