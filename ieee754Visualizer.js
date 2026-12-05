document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('ieee-input');
    const bitsEl = document.getElementById('ieee-bits');
    const output = document.getElementById('ieee-output');
    const statusEl = document.getElementById('ieee-status');
    const visualizeBtn = document.getElementById('btn-ieee-visualize');
    const clearBtn = document.getElementById('btn-ieee-clear');
    if (!input || !bitsEl || !output || !statusEl || !visualizeBtn) return;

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

    function parseInput(text) {
        const value = text.trim();
        if (!value) return null;

        if (/^0x[0-9a-f]+$/i.test(value)) {
            const digits = value.slice(2);
            if (digits.length > 16) return null;
            return { width: digits.length <= 8 ? 32 : 64, bits: BigInt('0x' + digits) };
        }

        if (/^0b[01]+$/.test(value)) {
            const digits = value.slice(2);
            if (digits.length > 64) return null;
            return { width: digits.length <= 32 ? 32 : 64, bits: BigInt('0b' + digits) };
        }

        const number = Number(value);
        if (Number.isNaN(number) && value !== 'NaN') return null;
        return { width: 64, number: number };
    }

    function classify(exp, mant, expBits, mantBits) {
        const maxExp = (1 << expBits) - 1;
        if (exp === maxExp) {
            if (mant === 0n) return 'Infinity';
            return 'NaN';
        }
        if (exp === 0) {
            if (mant === 0n) return 'Zero';
            return 'Subnormal';
        }
        return 'Normal';
    }

    function render(bits, width, value) {
        const expBits = width === 32 ? 8 : 11;
        const mantBits = width === 32 ? 23 : 52;
        const bias = width === 32 ? 127 : 1023;

        const sign = Number((bits >> BigInt(width - 1)) & 1n);
        const expMask = (1n << BigInt(expBits)) - 1n;
        const exp = Number((bits >> BigInt(mantBits)) & expMask);
        const mant = bits & ((1n << BigInt(mantBits)) - 1n);
        const kind = classify(exp, mant, expBits, mantBits);
        const expBin = exp.toString(2).padStart(expBits, '0');
        const mantBin = mant.toString(2).padStart(mantBits, '0');
        const fullBin = sign + expBin + mantBin;

        bitsEl.innerHTML = '<span class="bit-sign">' + sign + '</span>' +
            '<span class="bit-exp">' + expBin + '</span>' +
            '<span class="bit-mant">' + mantBin + '</span>';

        const rows = [
            ['Width', width + '-bit'],
            ['Sign', sign === 1 ? '1 (negative)' : '0 (positive)'],
            ['Exponent', exp + ' (0b' + expBin + ')'],
            ['Unbiased exponent', String(exp === 0 ? 1 - bias : exp - bias)],
            ['Mantissa', '0x' + mant.toString(16).toUpperCase()],
            ['Class', kind],
            ['Value', String(value)]
        ];

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (kind === 'NaN' || kind === 'Infinity' ? 'is-warn' : 'is-ok') + '">' +
            '<div class="result-title">' + kind + '</div>' +
            '<div class="result-detail mono">' + escapeHtml(fullBin) + '</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Field</th><th>Value</th></tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr><td>' + escapeHtml(row[0]) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(row[1]) + '</td></tr>';
        });
        html += '</tbody></table>';

        output.innerHTML = html;
        setStatus(kind + ' · ' + width + '-bit', kind === 'NaN' || kind === 'Infinity' ? 'repaired' : 'valid');
    }

    function visualize() {
        const parsed = parseInput(input.value);
        if (!parsed) {
            bitsEl.innerHTML = '';
            output.innerHTML = '<p class="table-empty">Enter a number, 0x…, or 0b… value.</p>';
            setStatus('Invalid input', 'invalid');
            return;
        }

        const buffer = new ArrayBuffer(8);
        const view = new DataView(buffer);

        if (parsed.width === 32) {
            const bits32 = Number(parsed.bits & 0xFFFFFFFFn);
            view.setUint32(0, bits32);
            render(BigInt(bits32), 32, view.getFloat32(0));
        } else {
            let bits64;
            let value;
            if (parsed.bits !== undefined) {
                bits64 = parsed.bits & 0xFFFFFFFFFFFFFFFFn;
                view.setBigUint64(0, bits64);
                value = view.getFloat64(0);
            } else {
                value = parsed.number;
                view.setFloat64(0, value);
                bits64 = view.getBigUint64(0);
            }
            render(bits64, 64, value);
        }
    }

    visualizeBtn.addEventListener('click', visualize);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            bitsEl.innerHTML = '';
            output.innerHTML = '<p class="table-empty">Visualize IEEE 754 sign, exponent and mantissa.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            visualize();
        }
    });
});
