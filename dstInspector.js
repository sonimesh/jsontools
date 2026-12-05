document.addEventListener('DOMContentLoaded', () => {
    const zoneSelect = document.getElementById('dst-zone');
    const yearInput = document.getElementById('dst-year');
    const output = document.getElementById('dst-output');
    const statusEl = document.getElementById('dst-status');
    const checkBtn = document.getElementById('btn-dst-check');
    const clearBtn = document.getElementById('btn-dst-clear');
    if (!zoneSelect || !yearInput || !output || !statusEl || !checkBtn) return;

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

    function offsetMinutes(zone, date) {
        let formatted;
        try {
            formatted = new Intl.DateTimeFormat('en-US', {
                timeZone: zone,
                timeZoneName: 'longOffset'
            }).formatToParts(date).find((part) => part.type === 'timeZoneName');
        } catch (err) {
            formatted = null;
        }
        const value = formatted ? formatted.value : 'GMT';
        if (value === 'GMT') return 0;
        const match = value.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
        if (!match) return 0;
        const sign = match[1] === '-' ? -1 : 1;
        return sign * (parseInt(match[2], 10) * 60 + parseInt(match[3] || '0', 10));
    }

    function offsetLabel(minutes) {
        const sign = minutes < 0 ? '-' : '+';
        const abs = Math.abs(minutes);
        return 'UTC' + sign + String(Math.floor(abs / 60)).padStart(2, '0') +
            ':' + String(abs % 60).padStart(2, '0');
    }

    function formatLocal(date, zone) {
        try {
            return new Intl.DateTimeFormat('en-GB', {
                timeZone: zone,
                year: 'numeric', month: 'short', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit',
                hour12: false
            }).format(date);
        } catch (err) {
            return date.toISOString();
        }
    }

    function findTransitions(zone, year) {
        const step = 6 * 3600 * 1000;
        const start = Date.UTC(year, 0, 1);
        const end = Date.UTC(year + 1, 0, 1);
        const transitions = [];
        let prev = offsetMinutes(zone, new Date(start));
        let cursor = start + step;

        while (cursor <= end) {
            const current = offsetMinutes(zone, new Date(cursor));
            if (current !== prev) {
                let low = cursor - step;
                let high = cursor;
                while (high - low > 1000) {
                    const mid = Math.floor((low + high) / 2);
                    if (offsetMinutes(zone, new Date(mid)) === prev) low = mid;
                    else high = mid;
                }
                transitions.push({ at: new Date(high), from: prev, to: current });
                prev = current;
            }
            cursor += step;
        }
        return transitions;
    }

    function check() {
        const zone = zoneSelect.value;
        const year = parseInt(yearInput.value, 10) || new Date().getUTCFullYear();
        if (year < 1900 || year > 2200) {
            output.innerHTML = '<p class="table-empty">Choose a year between 1900 and 2200.</p>';
            setStatus('Invalid year', 'invalid');
            return;
        }

        let transitions;
        try {
            transitions = findTransitions(zone, year);
        } catch (err) {
            output.innerHTML = '<p class="table-empty">Unknown time zone: ' + escapeHtml(zone) + '</p>';
            setStatus('Invalid zone', 'invalid');
            return;
        }

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (transitions.length ? 'is-warn' : 'is-ok') + '">' +
            '<div class="result-title">' + transitions.length + ' transition' +
            (transitions.length === 1 ? '' : 's') + ' in ' + year + '</div>' +
            '<div class="result-detail">' + escapeHtml(zone) + ' · offsets are standard time in January</div></div>';
        html += '</div>';

        if (transitions.length === 0) {
            html += '<p class="table-empty">This zone has no DST transitions in ' + year + '.</p>';
        } else {
            html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
                '<th>Local time</th><th>From</th><th>To</th><th>Change</th></tr></thead><tbody>';
            transitions.forEach((transition) => {
                const delta = transition.to - transition.from;
                html += '<tr><td>' + escapeHtml(formatLocal(transition.at, zone)) + '</td>' +
                    '<td class="mono">' + offsetLabel(transition.from) + '</td>' +
                    '<td class="mono">' + offsetLabel(transition.to) + '</td>' +
                    '<td>' + (delta > 0 ? 'clocks forward +' : 'clocks back ') +
                    (delta / 60) + ' min</td></tr>';
            });
            html += '</tbody></table>';
        }

        output.innerHTML = html;
        setStatus(transitions.length + ' transition' + (transitions.length === 1 ? '' : 's'),
            transitions.length ? 'repaired' : 'valid');
    }

    checkBtn.addEventListener('click', check);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            output.innerHTML = '<p class="table-empty">Pick a time zone and year to inspect DST.</p>';
            setStatus('Awaiting Input', '');
        });
    }
});
