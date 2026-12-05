document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('invisible-input');
    const output = document.getElementById('invisible-output');
    const statusEl = document.getElementById('invisible-status');
    const scanBtn = document.getElementById('btn-invisible-scan');
    const clearBtn = document.getElementById('btn-invisible-clear');
    if (!input || !output || !statusEl || !scanBtn) return;

    const RANGES = [
        [0x00AD, 0x00AD, 'SOFT HYPHEN'],
        [0x034F, 0x034F, 'COMBINING GRAPHEME JOINER'],
        [0x061C, 0x061C, 'ARABIC LETTER MARK'],
        [0x115F, 0x1160, 'HANGUL FILLER'],
        [0x17B4, 0x17B5, 'KHMER VOWEL INHERENT'],
        [0x180B, 0x180E, 'MONGOLIAN FREE VARIATION SELECTOR / VOWEL SEPARATOR'],
        [0x200B, 0x200F, 'ZERO WIDTH / BIDI MARK'],
        [0x202A, 0x202E, 'BIDI EMBEDDING / OVERRIDE'],
        [0x2060, 0x2064, 'WORD JOINER / INVISIBLE OPERATOR'],
        [0x2066, 0x2069, 'BIDI ISOLATE'],
        [0x206A, 0x206F, 'DEPRECATED FORMAT CHARACTER'],
        [0x3164, 0x3164, 'HANGUL FILLER'],
        [0xFE00, 0xFE0F, 'VARIATION SELECTOR'],
        [0xFEFF, 0xFEFF, 'ZERO WIDTH NO-BREAK SPACE (BOM)'],
        [0xFFA0, 0xFFA0, 'HALFWIDTH HANGUL FILLER'],
        [0xFFF9, 0xFFFB, 'INTERLINEAR ANNOTATION'],
        [0x1D173, 0x1D17A, 'MUSICAL SYMBOL'],
        [0xE0000, 0xE007F, 'TAG CHARACTER'],
        [0xE0100, 0xE01EF, 'VARIATION SELECTOR SUPPLEMENT']
    ];

    const NAMES = {
        0x00AD: 'SOFT HYPHEN',
        0x034F: 'COMBINING GRAPHEME JOINER',
        0x061C: 'ARABIC LETTER MARK',
        0x180E: 'MONGOLIAN VOWEL SEPARATOR',
        0x200B: 'ZERO WIDTH SPACE',
        0x200C: 'ZERO WIDTH NON-JOINER',
        0x200D: 'ZERO WIDTH JOINER',
        0x200E: 'LEFT-TO-RIGHT MARK',
        0x200F: 'RIGHT-TO-LEFT MARK',
        0x202A: 'LEFT-TO-RIGHT EMBEDDING',
        0x202B: 'RIGHT-TO-LEFT EMBEDDING',
        0x202C: 'POP DIRECTIONAL FORMATTING',
        0x202D: 'LEFT-TO-RIGHT OVERRIDE',
        0x202E: 'RIGHT-TO-LEFT OVERRIDE',
        0x2060: 'WORD JOINER',
        0x2061: 'FUNCTION APPLICATION',
        0x2062: 'INVISIBLE TIMES',
        0x2063: 'INVISIBLE SEPARATOR',
        0x2064: 'INVISIBLE PLUS',
        0x2066: 'LEFT-TO-RIGHT ISOLATE',
        0x2067: 'RIGHT-TO-LEFT ISOLATE',
        0x2068: 'FIRST STRONG ISOLATE',
        0x2069: 'POP DIRECTIONAL ISOLATE',
        0xFEFF: 'ZERO WIDTH NO-BREAK SPACE (BOM)'
    };

    function hex(cp, width) {
        return 'U+' + cp.toString(16).toUpperCase().padStart(width || 4, '0');
    }

    function nameFor(cp) {
        if (NAMES[cp]) return NAMES[cp];
        for (const range of RANGES) {
            if (cp >= range[0] && cp <= range[1]) return range[2];
        }
        return 'INVISIBLE / FORMAT';
    }

    function isInvisible(cp) {
        return RANGES.some((range) => cp >= range[0] && cp <= range[1]);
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

    function visible(ch) {
        const cp = ch.codePointAt(0);
        if (cp === 0x0A) return '⏎';
        if (cp === 0x09) return '⇥';
        if (cp < 0x20 || cp === 0x7F) return '·';
        return ch;
    }

    function contextFor(text, index, length) {
        const start = Math.max(0, index - 14);
        const end = Math.min(text.length, index + length + 14);
        const before = Array.from(text.slice(start, index)).map(visible).join('');
        const after = Array.from(text.slice(index + length, end)).map(visible).join('');
        return before + '⟦' + hex(text.codePointAt(index)) + '⟧' + after;
    }

    function scan() {
        const text = input.value;
        if (!text) {
            output.innerHTML = '<p class="table-empty">Enter some text first.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const findings = [];
        let i = 0;
        while (i < text.length) {
            const cp = text.codePointAt(i);
            const ch = String.fromCodePoint(cp);
            if (isInvisible(cp)) {
                findings.push({
                    index: i,
                    cp: cp,
                    name: nameFor(cp),
                    context: contextFor(text, i, ch.length)
                });
            }
            i += ch.length;
        }

        if (findings.length === 0) {
            output.innerHTML = '<p class="table-empty">No invisible characters found.</p>';
            setStatus('Clean', 'valid');
            return;
        }

        const counts = new Map();
        findings.forEach((finding) => {
            counts.set(finding.cp, (counts.get(finding.cp) || 0) + 1);
        });

        let html = '<div class="result-list">';
        html += '<div class="result-item is-warn"><div class="result-title">' +
            findings.length + ' invisible character' + (findings.length === 1 ? '' : 's') + ' found</div>' +
            '<div class="result-detail">' + counts.size + ' distinct code point' + (counts.size === 1 ? '' : 's') + '</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>#</th><th>Code point</th><th>Name</th><th>Context</th></tr></thead><tbody>';
        findings.slice(0, 500).forEach((finding, index) => {
            html += '<tr><td>' + (index + 1) + '</td>' +
                '<td class="mono">' + hex(finding.cp) + '</td>' +
                '<td>' + escapeHtml(finding.name) + '</td>' +
                '<td class="wrap">' + escapeHtml(finding.context) + '</td></tr>';
        });
        html += '</tbody></table>';
        if (findings.length > 500) {
            html += '<p class="table-empty">Showing first 500 of ' + findings.length + '.</p>';
        }

        output.innerHTML = html;
        setStatus(findings.length + ' found', 'repaired');
    }

    scanBtn.addEventListener('click', scan);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Run a scan to find invisible characters.</p>';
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
