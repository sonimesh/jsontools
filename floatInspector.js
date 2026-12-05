document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('float-input');
    const output = document.getElementById('float-output');
    const statusEl = document.getElementById('float-status');
    const inspectBtn = document.getElementById('btn-float-inspect');
    const clearBtn = document.getElementById('btn-float-clear');
    if (!input || !output || !statusEl || !inspectBtn) return;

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

    function ulp(value) {
        if (value === 0) return Number.MIN_VALUE;
        const buffer = new ArrayBuffer(8);
        const view = new DataView(buffer);

        view.setFloat64(0, value);
        let bits = view.getBigUint64(0);
        bits = value > 0 ? bits + 1n : bits - 1n;
        view.setBigUint64(0, bits);
        const up = view.getFloat64(0);

        view.setFloat64(0, value);
        bits = view.getBigUint64(0);
        bits = value > 0 ? bits - 1n : bits + 1n;
        view.setBigUint64(0, bits);
        const down = view.getFloat64(0);

        const gaps = [];
        if (Number.isFinite(up)) gaps.push(Math.abs(up - value));
        if (Number.isFinite(down)) gaps.push(Math.abs(value - down));
        return gaps.length ? Math.min.apply(null, gaps) : NaN;
    }

    function inspect() {
        const raw = input.value.trim();
        if (!raw) {
            output.innerHTML = '<p class="table-empty">Enter a number, e.g. 0.1.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const value = Number(raw);
        if (Number.isNaN(value) && raw !== 'NaN') {
            output.innerHTML = '<p class="table-empty">Not a valid number.</p>';
            setStatus('Invalid number', 'invalid');
            return;
        }

        const gap = ulp(value);
        const exactInteger = Number.isInteger(value);
        const safe = Number.isSafeInteger(value);
        const roundTrip = Number(value.toString()) === value;
        const json = JSON.stringify(value);
        const exp = (value !== 0 && Number.isFinite(value))
            ? Math.floor(Math.log2(Math.abs(value)))
            : 0;

        const rows = [
            ['Input', raw],
            ['Parsed value', String(value)],
            ['toString()', value.toString()],
            ['toPrecision(17)', Number.isFinite(value) ? value.toPrecision(17) : String(value)],
            ['toExponential()', Number.isFinite(value) ? value.toExponential() : String(value)],
            ['JSON', json],
            ['Binary exponent', String(exp)],
            ['ULP (gap to next)', Number.isNaN(gap) ? 'n/a' : gap.toExponential(6)],
            ['Number.EPSILON', Number.EPSILON.toExponential(6)],
            ['Integer', exactInteger ? 'yes' : 'no'],
            ['Safe integer', safe ? 'yes' : 'no'],
            ['String round-trip', roundTrip ? 'exact' : 'lossy'],
            ['0.1 + 0.2 === 0.3', (0.1 + 0.2 === 0.3) ? 'true' : 'false'],
            ['0.1 + 0.2', (0.1 + 0.2).toPrecision(17)]
        ];

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (safe ? 'is-ok' : 'is-warn') + '">' +
            '<div class="result-title">' + escapeHtml(String(value)) + '</div>' +
            '<div class="result-detail">' + (exactInteger
                ? (safe ? 'Exact safe integer' : 'Integer outside the safe range')
                : 'Binary floating-point approximation') + '</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Property</th><th>Value</th></tr></thead><tbody>';
        rows.forEach((row) => {
            html += '<tr><td>' + escapeHtml(row[0]) + '</td>' +
                '<td class="mono wrap">' + escapeHtml(row[1]) + '</td></tr>';
        });
        html += '</tbody></table>';

        output.innerHTML = html;
        setStatus('IEEE 754 double', 'valid');
    }

    inspectBtn.addEventListener('click', inspect);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Inspect a number\'s floating-point representation.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            inspect();
        }
    });
});
