document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('bidi-input');
    const output = document.getElementById('bidi-output');
    const statusEl = document.getElementById('bidi-status');
    const scanBtn = document.getElementById('btn-bidi-scan');
    const clearBtn = document.getElementById('btn-bidi-clear');
    if (!input || !output || !statusEl || !scanBtn) return;

    const CONTROLS = {
        0x061C: ['ARABIC LETTER MARK', 'mark'],
        0x200E: ['LEFT-TO-RIGHT MARK', 'mark'],
        0x200F: ['RIGHT-TO-LEFT MARK', 'mark'],
        0x202A: ['LEFT-TO-RIGHT EMBEDDING', 'embedding'],
        0x202B: ['RIGHT-TO-LEFT EMBEDDING', 'embedding'],
        0x202C: ['POP DIRECTIONAL FORMATTING', 'pop'],
        0x202D: ['LEFT-TO-RIGHT OVERRIDE', 'override'],
        0x202E: ['RIGHT-TO-LEFT OVERRIDE', 'override'],
        0x2066: ['LEFT-TO-RIGHT ISOLATE', 'isolate'],
        0x2067: ['RIGHT-TO-LEFT ISOLATE', 'isolate'],
        0x2068: ['FIRST STRONG ISOLATE', 'isolate'],
        0x2069: ['POP DIRECTIONAL ISOLATE', 'pop-isolate']
    };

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

    function scan() {
        const text = input.value;
        if (!text) {
            output.innerHTML = '<p class="table-empty">Enter some text first.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const findings = [];
        let embeddings = 0;
        let pops = 0;
        let isolates = 0;
        let isolatePops = 0;
        let overrides = 0;
        let escaped = '';
        let i = 0;

        while (i < text.length) {
            const cp = text.codePointAt(i);
            const ch = String.fromCodePoint(cp);
            const info = CONTROLS[cp];
            if (info) {
                findings.push({ index: i, cp: cp, name: info[0], kind: info[1] });
                if (info[1] === 'embedding' || info[1] === 'override') embeddings++;
                if (info[1] === 'pop') pops++;
                if (info[1] === 'isolate') isolates++;
                if (info[1] === 'pop-isolate') isolatePops++;
                if (info[1] === 'override') overrides++;
                escaped += '\\u' + cp.toString(16).toUpperCase().padStart(4, '0');
            } else {
                escaped += ch;
            }
            i += ch.length;
        }

        if (findings.length === 0) {
            output.innerHTML = '<p class="table-empty">No bidirectional control characters found.</p>';
            setStatus('Clean', 'valid');
            return;
        }

        const unbalancedEmbed = embeddings !== pops;
        const unbalancedIsolate = isolates !== isolatePops;
        const dangerous = overrides > 0 || unbalancedEmbed || unbalancedIsolate;

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (dangerous ? 'is-error' : 'is-warn') + '">' +
            '<div class="result-title">' + findings.length + ' bidi control' + (findings.length === 1 ? '' : 's') + ' found</div>' +
            '<div class="result-detail">Embeddings/overrides: ' + embeddings + ' open, ' + pops + ' pop · ' +
            'Isolates: ' + isolates + ' open, ' + isolatePops + ' pop' +
            (overrides > 0 ? ' · directional override present (Trojan Source pattern)' : '') + '</div></div>';

        if (unbalancedEmbed) html += '<div class="result-item is-error"><div class="result-title">Unbalanced embeddings/overrides</div><div class="result-detail">Every LRE/RLE/LRO/RLO should be closed with a PDF (U+202C).</div></div>';
        if (unbalancedIsolate) html += '<div class="result-item is-error"><div class="result-title">Unbalanced isolates</div><div class="result-detail">Every LRI/RLI/FSI should be closed with a PDI (U+2069).</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>#</th><th>Index</th><th>Code point</th><th>Name</th><th>Kind</th></tr></thead><tbody>';
        findings.forEach((finding, index) => {
            html += '<tr><td>' + (index + 1) + '</td>' +
                '<td>' + finding.index + '</td>' +
                '<td class="mono">' + hex(finding.cp) + '</td>' +
                '<td>' + escapeHtml(finding.name) + '</td>' +
                '<td>' + escapeHtml(finding.kind) + '</td></tr>';
        });
        html += '</tbody></table>';

        html += '<p class="field-label" style="margin:14px 0 6px">Escaped view</p>';
        html += '<pre class="preview-box">' + escapeHtml(escaped) + '</pre>';

        output.innerHTML = html;
        setStatus(dangerous ? 'High risk' : findings.length + ' controls', dangerous ? 'invalid' : 'repaired');
    }

    scanBtn.addEventListener('click', scan);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Run a scan to inspect bidirectional controls.</p>';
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
