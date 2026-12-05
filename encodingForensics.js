document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('enc-input');
    const findingsEl = document.getElementById('enc-findings');
    const previewEl = document.getElementById('enc-preview');
    const statusEl = document.getElementById('enc-status');
    const analyzeBtn = document.getElementById('btn-enc-analyze');
    const clearBtn = document.getElementById('btn-enc-clear');
    if (!input || !findingsEl || !previewEl || !statusEl || !analyzeBtn) return;

    const Decoder = (typeof TextDecoder !== 'undefined') ? TextDecoder
        : (typeof window !== 'undefined' ? window.TextDecoder : null);

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function parseHex(text) {
        const cleaned = text
            .replace(/0x/gi, ' ')
            .replace(/\\x/gi, ' ')
            .replace(/[^0-9a-fA-F]+/g, ' ');
        const tokens = cleaned.trim().split(/\s+/).filter(Boolean);
        const bytes = [];
        for (const token of tokens) {
            if (token.length % 2 !== 0) return null;
            for (let i = 0; i < token.length; i += 2) {
                bytes.push(parseInt(token.slice(i, i + 2), 16));
            }
        }
        return bytes;
    }

    function decodeWith(label, bytes) {
        if (!Decoder) return '';
        try {
            return new Decoder(label).decode(Uint8Array.from(bytes));
        } catch (err) {
            return '';
        }
    }

    function analyze() {
        const bytes = parseHex(input.value);
        if (!bytes || bytes.length === 0) {
            findingsEl.innerHTML = '<p class="table-empty">Enter bytes as hex, e.g. 48 65 6c 6c 6f.</p>';
            previewEl.textContent = '';
            setStatus('Invalid hex', 'invalid');
            return;
        }

        let bom = '';
        let start = 0;
        let suggested = '';

        if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
            bom = 'UTF-8 BOM'; start = 3; suggested = 'UTF-8';
        } else if (bytes[0] === 0xFF && bytes[1] === 0xFE && bytes[2] === 0x00 && bytes[3] === 0x00) {
            bom = 'UTF-32 LE BOM'; start = 4; suggested = 'UTF-32LE';
        } else if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0xFE && bytes[3] === 0xFF) {
            bom = 'UTF-32 BE BOM'; start = 4; suggested = 'UTF-32BE';
        } else if (bytes[0] === 0xFF && bytes[1] === 0xFE) {
            bom = 'UTF-16 LE BOM'; start = 2; suggested = 'UTF-16LE';
        } else if (bytes[0] === 0xFE && bytes[1] === 0xFF) {
            bom = 'UTF-16 BE BOM'; start = 2; suggested = 'UTF-16BE';
        }

        const body = bytes.slice(start);
        const ascii = body.every((b) => b < 0x80);

        let utf8 = false;
        if (Decoder) {
            try {
                new Decoder('utf-8', { fatal: true }).decode(Uint8Array.from(body));
                utf8 = true;
            } catch (err) {
                utf8 = false;
            }
        }

        let nullEven = 0;
        let nullOdd = 0;
        for (let i = 0; i < body.length; i++) {
            if (body[i] === 0) {
                if (i % 2 === 0) nullEven++;
                else nullOdd++;
            }
        }
        const evenLength = body.length % 2 === 0;
        const utf16le = evenLength && nullOdd > 0 && nullEven === 0;
        const utf16be = evenLength && nullEven > 0 && nullOdd === 0;

        if (!bom) {
            if (ascii) suggested = 'ASCII';
            else if (utf8) suggested = 'UTF-8';
            else if (utf16le) suggested = 'UTF-16LE';
            else if (utf16be) suggested = 'UTF-16BE';
            else suggested = 'Latin-1 / Windows-1252';
        }

        let controls = 0;
        let high = 0;
        body.forEach((b) => {
            if (b >= 0x80) high++;
            if (b < 0x20 && b !== 0x09 && b !== 0x0A && b !== 0x0D) controls++;
        });

        let preview = '';
        if (suggested === 'UTF-16LE') preview = decodeWith('utf-16le', body);
        else if (suggested === 'UTF-16BE') preview = decodeWith('utf-16be', body);
        else if (suggested === 'UTF-32LE' || suggested === 'UTF-32BE') preview = '(UTF-32 preview not supported)';
        else if (suggested === 'Latin-1 / Windows-1252') preview = decodeWith('windows-1252', body);
        else preview = decodeWith('utf-8', body);

        const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');

        let html = '<div class="result-list">';
        html += '<div class="result-item is-ok"><div class="result-title">Suggested: ' + suggested + '</div>' +
            '<div class="result-detail">' + bytes.length + ' bytes · BOM: ' + (bom || 'none') + '</div></div>';
        html += '<div class="result-item"><div class="result-title">ASCII: ' + (ascii ? 'yes' : 'no') +
            ' · Valid UTF-8: ' + (utf8 ? 'yes' : 'no') + '</div></div>';
        html += '<div class="result-item"><div class="result-title">Non-ASCII bytes: ' + high +
            ' · Control bytes: ' + controls + '</div></div>';
        html += '<div class="result-item"><div class="result-title">Hex</div>' +
            '<div class="result-detail mono">' + hex.slice(0, 400) + (hex.length > 400 ? ' …' : '') + '</div></div>';
        html += '</div>';

        findingsEl.innerHTML = html;
        previewEl.textContent = preview;
        setStatus(bytes.length + ' bytes · ' + suggested, 'valid');
    }

    analyzeBtn.addEventListener('click', analyze);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            findingsEl.innerHTML = '<p class="table-empty">Paste hex bytes to inspect the encoding.</p>';
            previewEl.textContent = '';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            analyze();
        }
    });
});
