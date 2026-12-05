document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('leap-datetime');
    const output = document.getElementById('leap-output');
    const statusEl = document.getElementById('leap-status');
    const checkBtn = document.getElementById('btn-leap-check');
    const clearBtn = document.getElementById('btn-leap-clear');
    if (!input || !output || !statusEl || !checkBtn) return;

    const LEAP_SECONDS = [
        '1972-06-30', '1972-12-31', '1973-12-31', '1974-12-31', '1975-12-31',
        '1976-12-31', '1977-12-31', '1978-12-31', '1979-12-31', '1981-06-30',
        '1982-06-30', '1983-06-30', '1985-06-30', '1987-12-31', '1989-12-31',
        '1990-12-31', '1992-06-30', '1993-06-30', '1994-06-30', '1995-12-31',
        '1997-06-30', '1998-12-31', '2005-12-31', '2008-12-31', '2012-06-30',
        '2015-06-30', '2016-12-31'
    ];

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

    function parseInput(value) {
        const match = value.trim().match(
            /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?\s*(Z|[+-]\d{2}:?\d{2})?$/
        );
        if (!match) return null;
        const date = match[1] + '-' + match[2] + '-' + match[3];
        const time = match[4] !== undefined
            ? match[4] + ':' + match[5] + ':' + (match[6] !== undefined ? match[6] : '00')
            : '00:00:00';
        return { date: date, time: time, zone: match[7] || 'UTC' };
    }

    function countForYear(year) {
        return LEAP_SECONDS.filter((date) => date.slice(0, 4) === String(year)).length;
    }

    function check() {
        const value = input.value.trim();
        if (!value) {
            output.innerHTML = '<p class="table-empty">Enter a UTC date/time, e.g. 2016-12-31T23:59:60Z.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const parsed = parseInput(value);
        if (!parsed) {
            output.innerHTML = '<p class="table-empty">Could not parse. Use YYYY-MM-DD or YYYY-MM-DDTHH:MM:SSZ.</p>';
            setStatus('Invalid format', 'invalid');
            return;
        }

        const index = LEAP_SECONDS.indexOf(parsed.date);
        const isLeapInstant = parsed.time === '23:59:60';
        const year = parseInt(parsed.date.slice(0, 4), 10);

        let verdict;
        let detail;
        let type;

        if (isLeapInstant && index !== -1) {
            verdict = 'Leap second insertion instant';
            detail = 'UTC 23:59:60 existed on this date. TAI-UTC becomes ' + (11 + index) + ' s afterwards.';
            type = 'valid';
        } else if (isLeapInstant) {
            verdict = 'Not a leap second date';
            detail = 'No leap second was inserted at 23:59:60 UTC on ' + parsed.date + '.';
            type = 'invalid';
        } else if (index !== -1) {
            verdict = 'Leap second date';
            detail = 'A leap second was inserted at 23:59:60 UTC on this date. TAI-UTC became ' + (11 + index) + ' s.';
            type = 'repaired';
        } else {
            verdict = 'No leap second';
            detail = 'No leap second was inserted on ' + parsed.date + '.';
            type = 'valid';
        }

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (type === 'invalid' ? 'is-error' : (type === 'repaired' ? 'is-warn' : 'is-ok')) + '">' +
            '<div class="result-title">' + verdict + '</div>' +
            '<div class="result-detail">' + escapeHtml(detail) + '</div></div>';
        html += '<div class="result-item"><div class="result-title">Leap seconds in ' + year + '</div>' +
            '<div class="result-detail">' + countForYear(year) + '</div></div>';
        html += '</div>';

        html += '<p class="field-label" style="margin:14px 0 6px">Recent leap seconds</p>';
        html += '<table class="data-table"><thead><tr><th>Date (UTC)</th><th>TAI-UTC after</th></tr></thead><tbody>';
        LEAP_SECONDS.slice(-6).forEach((date, offset) => {
            const globalIndex = LEAP_SECONDS.length - 6 + offset;
            html += '<tr><td class="mono">' + date + ' 23:59:60</td><td>' + (11 + globalIndex) + ' s</td></tr>';
        });
        html += '</tbody></table>';
        html += '<p class="notice" style="margin-top:10px">Unix time ignores leap seconds; 23:59:60 is not representable as a POSIX timestamp.</p>';

        output.innerHTML = html;
        setStatus(verdict, type);
    }

    checkBtn.addEventListener('click', check);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Check a UTC instant against the leap second table.</p>';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            check();
        }
    });
});
