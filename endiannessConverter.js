document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('endian-input');
    const modeSelect = document.getElementById('endian-mode');
    const widthSelect = document.getElementById('endian-width');
    const output = document.getElementById('endian-output');
    const statusEl = document.getElementById('endian-status');
    const convertBtn = document.getElementById('btn-endian-convert');
    const clearBtn = document.getElementById('btn-endian-clear');
    if (!input || !modeSelect || !widthSelect || !output || !statusEl || !convertBtn) return;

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

    function parseInput(text, mode, widthBytes) {
        const value = text.trim();
        const resolved = mode === 'auto'
            ? (/^0x/i.test(value) ? 'hex' : (/^0b/i.test(value) ? 'bin' : 'dec'))
            : mode;

        let bytes = [];
        if (resolved === 'hex') {
            const hex = value.replace(/^0x/i, '').replace(/[^0-9a-fA-F]/g, '');
            if (!hex || hex.length % 2 !== 0) return null;
            for (let i = 0; i < hex.length; i += 2) {
                bytes.push(parseInt(hex.slice(i, i + 2), 16));
            }
        } else if (resolved === 'bin') {
            const bin = value.replace(/^0b/i, '').replace(/[^01]/g, '');
            if (!bin) return null;
            const padded = bin.padStart(Math.ceil(bin.length / 8) * 8, '0');
            for (let i = 0; i < padded.length; i += 8) {
                bytes.push(parseInt(padded.slice(i, i + 8), 2));
            }
        } else {
            let number;
            try {
                number = BigInt(value);
            } catch (err) {
                return null;
            }
            const totalBits = BigInt(widthBytes * 8);
            if (number < 0n) number = (1n << totalBits) + number;
            const mask = (1n << totalBits) - 1n;
            number &= mask;
            for (let i = widthBytes - 1; i >= 0; i--) {
                bytes.push(Number((number >> BigInt(i * 8)) & 0xFFn));
            }
        }

        return bytes;
    }

    function normalize(bytes, widthBytes) {
        if (bytes.length === widthBytes) return bytes.slice();
        if (bytes.length > widthBytes) return bytes.slice(bytes.length - widthBytes);
        const padded = new Array(widthBytes - bytes.length).fill(0);
        return padded.concat(bytes);
    }

    function toHex(bytes) {
        return bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');
    }

    function toBinary(bytes) {
        return bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ');
    }

    function toUnsigned(bytes) {
        return bytes.reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n);
    }

    function toSigned(bytes) {
        const bits = BigInt(bytes.length * 8);
        const unsigned = toUnsigned(bytes);
        const top = 1n << (bits - 1n);
        return unsigned >= top ? unsigned - (1n << bits) : unsigned;
    }

    function convert() {
        const widthBits = parseInt(widthSelect.value, 10) || 32;
        const widthBytes = widthBits / 8;
        const mode = modeSelect.value;

        if (!input.value.trim()) {
            output.innerHTML = '<p class="table-empty">Enter a number or byte sequence.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const parsed = parseInput(input.value, mode, widthBytes);
        if (!parsed || parsed.length === 0) {
            output.innerHTML = '<p class="table-empty">Could not parse the input for this mode.</p>';
            setStatus('Invalid input', 'invalid');
            return;
        }

        const big = normalize(parsed, widthBytes);
        const little = big.slice().reverse();
        const unsigned = toUnsigned(big);
        const signed = toSigned(big);

        const rows = [
            ['Width', widthBits + '-bit (' + widthBytes + ' bytes)'],
            ['Big-endian bytes', toHex(big)],
            ['Little-endian bytes', toHex(little)],
            ['Big-endian hex', '0x' + big.map((b) => b.toString(16).padStart(2, '0')).join('')],
            ['Little-endian hex', '0x' + little.map((b) => b.toString(16).padStart(2, '0')).join('')],
            ['Unsigned (BE)', unsigned.toString()],
            ['Signed two\'s complement', signed.toString()],
            ['Binary (BE)', toBinary(big)],
            ['Binary (LE)', toBinary(little)]
        ];

        let html = '<div class="result-list">';
        html += '<div class="result-item is-ok">' +
            '<div class="result-title">' + widthBits + '-bit word</div>' +
            '<div class="result-detail mono">BE ' + escapeHtml(toHex(big)) +
            ' · LE ' + escapeHtml(toHex(little)) + '</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Representation</th><th>Value</th></tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr><td>' + escapeHtml(row[0]) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(row[1]) + '</td></tr>';
        });
        html += '</tbody></table>';

        output.innerHTML = html;
        setStatus(widthBits + '-bit · BE/LE', 'valid');
    }

    convertBtn.addEventListener('click', convert);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Convert between big-endian and little-endian.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            convert();
        }
    });
});
