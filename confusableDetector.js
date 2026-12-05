document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('conf-input');
    const output = document.getElementById('conf-output');
    const statusEl = document.getElementById('conf-status');
    const scanBtn = document.getElementById('btn-conf-scan');
    const clearBtn = document.getElementById('btn-conf-clear');
    if (!input || !output || !statusEl || !scanBtn) return;

    const CYRILLIC = {
        0x0410: 'A', 0x0412: 'B', 0x0415: 'E', 0x041A: 'K', 0x041C: 'M', 0x041D: 'H',
        0x041E: 'O', 0x0420: 'P', 0x0421: 'C', 0x0422: 'T', 0x0423: 'Y', 0x0425: 'X',
        0x0430: 'a', 0x0435: 'e', 0x043E: 'o', 0x0440: 'p', 0x0441: 'c', 0x0443: 'y',
        0x0445: 'x', 0x0456: 'i', 0x0458: 'j', 0x0455: 's', 0x0501: 'd', 0x04BB: 'h',
        0x04CF: 'l', 0x051B: 'q', 0x051D: 'w', 0x0261: 'g'
    };

    const GREEK = {
        0x0391: 'A', 0x0392: 'B', 0x0395: 'E', 0x0396: 'Z', 0x0397: 'H', 0x0399: 'I',
        0x039A: 'K', 0x039C: 'M', 0x039D: 'N', 0x039F: 'O', 0x03A1: 'P', 0x03A4: 'T',
        0x03A5: 'Y', 0x03A7: 'X', 0x03B1: 'a', 0x03B5: 'e', 0x03B9: 'i', 0x03BA: 'k',
        0x03BD: 'v', 0x03BF: 'o', 0x03C1: 'p', 0x03C4: 't', 0x03C5: 'u', 0x03C7: 'x'
    };

    const LATIN = /\p{Script=Latin}/u;
    const CYRILLIC_RE = /\p{Script=Cyrillic}/u;
    const GREEK_RE = /\p{Script=Greek}/u;

    function hex(cp) {
        return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
    }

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

    function looksLike(ch) {
        const cp = ch.codePointAt(0);
        if (CYRILLIC[cp]) return { skeleton: CYRILLIC[cp], script: 'Cyrillic' };
        if (GREEK[cp]) return { skeleton: GREEK[cp], script: 'Greek' };
        const nfkc = ch.normalize('NFKC');
        if (nfkc !== ch && /^[A-Za-z0-9]+$/.test(nfkc)) {
            return { skeleton: nfkc, script: 'Compatibility' };
        }
        return null;
    }

    function contextFor(text, index, length) {
        const start = Math.max(0, index - 12);
        const end = Math.min(text.length, index + length + 12);
        const before = text.slice(start, index);
        const after = text.slice(index + length, end);
        return before + '⟦' + text.slice(index, index + length) + '⟧' + after;
    }

    function scan() {
        const text = input.value;
        if (!text) {
            output.innerHTML = '<p class="table-empty">Enter some text first.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const findings = [];
        let skeleton = '';
        let i = 0;
        while (i < text.length) {
            const cp = text.codePointAt(i);
            const ch = String.fromCodePoint(cp);
            const match = looksLike(ch);
            if (match) {
                findings.push({
                    index: i,
                    char: ch,
                    cp: cp,
                    skeleton: match.skeleton,
                    script: match.script,
                    context: contextFor(text, i, ch.length)
                });
                skeleton += match.skeleton;
            } else {
                skeleton += ch;
            }
            i += ch.length;
        }

        const tokens = text.match(/[\p{L}\p{N}_]+/gu) || [];
        const mixed = tokens.filter((token) =>
            LATIN.test(token) && (CYRILLIC_RE.test(token) || GREEK_RE.test(token))
        );

        if (findings.length === 0 && mixed.length === 0) {
            output.innerHTML = '<p class="table-empty">No confusable characters or mixed-script words detected.</p>';
            setStatus('Clean', 'valid');
            return;
        }

        let html = '<div class="result-list">';
        html += '<div class="result-item is-warn"><div class="result-title">' +
            findings.length + ' confusable character' + (findings.length === 1 ? '' : 's') +
            ' · ' + mixed.length + ' mixed-script word' + (mixed.length === 1 ? '' : 's') +
            '</div><div class="result-detail">Mixed Latin/Cyrillic or Latin/Greek words are a common phishing signal.</div></div>';

        mixed.slice(0, 50).forEach((token) => {
            html += '<div class="result-item is-error"><div class="result-title">Mixed scripts: ' +
                escapeHtml(token) + '</div></div>';
        });
        html += '</div>';

        if (findings.length > 0) {
            html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
                '<th>#</th><th>Char</th><th>Code point</th><th>Script</th><th>Looks like</th><th>Context</th>' +
                '</tr></thead><tbody>';
            findings.slice(0, 500).forEach((finding, index) => {
                html += '<tr><td>' + (index + 1) + '</td>' +
                    '<td class="mono">' + escapeHtml(finding.char) + '</td>' +
                    '<td class="mono">' + hex(finding.cp) + '</td>' +
                    '<td>' + escapeHtml(finding.script) + '</td>' +
                    '<td class="mono">' + escapeHtml(finding.skeleton) + '</td>' +
                    '<td class="wrap">' + escapeHtml(finding.context) + '</td></tr>';
            });
            html += '</tbody></table>';
            html += '<p class="field-label" style="margin:14px 0 6px">Normalized skeleton</p>';
            html += '<pre class="preview-box">' + escapeHtml(skeleton) + '</pre>';
        }

        output.innerHTML = html;
        setStatus(findings.length + ' confusable · ' + mixed.length + ' mixed', 'repaired');
    }

    scanBtn.addEventListener('click', scan);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Run a scan to detect lookalike characters.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }
    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            scan();
        }
    });
});
