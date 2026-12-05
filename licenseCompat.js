document.addEventListener('DOMContentLoaded', () => {
    const projectSelect = document.getElementById('license-project');
    const input = document.getElementById('license-input');
    const output = document.getElementById('license-output');
    const statusEl = document.getElementById('license-status');
    const checkBtn = document.getElementById('btn-license-check');
    const clearBtn = document.getElementById('btn-license-clear');
    if (!projectSelect || !input || !output || !statusEl || !checkBtn) return;

    const PERMISSIVE = new Set([
        'MIT', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'Apache-2.0', 'Unlicense', 'CC0-1.0'
    ]);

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

    function evaluate(project, dep) {
        if (dep === project) return 'ok';
        if (PERMISSIVE.has(dep)) return 'ok';

        if (dep === 'MPL-2.0') {
            if (project === 'MPL-2.0' || project === 'GPL-2.0' || project === 'GPL-3.0' ||
                project === 'AGPL-3.0' || project === 'LGPL-2.1' || project === 'LGPL-3.0' ||
                PERMISSIVE.has(project)) return 'ok';
            return 'warn';
        }

        if (dep === 'EPL-2.0') {
            return project === 'EPL-2.0' ? 'ok' : 'warn';
        }

        if (dep === 'LGPL-2.1') {
            if (project === 'LGPL-2.1') return 'ok';
            if (project === 'GPL-2.0' || project === 'GPL-3.0' || project === 'AGPL-3.0') return 'ok';
            return 'warn';
        }

        if (dep === 'LGPL-3.0') {
            if (project === 'LGPL-3.0' || project === 'GPL-3.0' || project === 'AGPL-3.0') return 'ok';
            if (project === 'GPL-2.0') return 'error';
            return 'warn';
        }

        if (dep === 'GPL-2.0') {
            if (project === 'GPL-2.0') return 'ok';
            if (project === 'GPL-3.0' || project === 'AGPL-3.0') return 'error';
            return 'warn';
        }

        if (dep === 'GPL-3.0') {
            if (project === 'GPL-3.0' || project === 'AGPL-3.0') return 'ok';
            if (project === 'GPL-2.0') return 'error';
            return 'warn';
        }

        if (dep === 'AGPL-3.0') {
            return project === 'AGPL-3.0' ? 'ok' : 'warn';
        }

        return 'warn';
    }

    function noteFor(verdict, dep) {
        if (verdict === 'ok') return 'Compatible with your project license.';
        if (verdict === 'error') {
            return dep === 'GPL-2.0'
                ? 'GPL-2.0 is incompatible with GPL-3.0/AGPL-3.0 projects.'
                : 'License conflict — these terms cannot be combined.';
        }
        if (!PERMISSIVE.has(dep)) {
            return 'Review obligations: copyleft may require relicensing or dynamic linking.';
        }
        return 'Review the license text for attribution requirements.';
    }

    function check() {
        const project = projectSelect.value;
        const lines = input.value.split('\n').map((line) => line.trim()).filter(Boolean);

        if (lines.length === 0) {
            output.innerHTML = '<p class="table-empty">Add at least one dependency license, e.g. MIT lodash.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const rows = [];
        let ok = 0;
        let warn = 0;
        let error = 0;

        lines.forEach((line) => {
            const parts = line.split(/\s+/);
            const license = parts[0];
            const name = parts.slice(1).join(' ') || '(unnamed)';
            const verdict = evaluate(project, license);
            if (verdict === 'ok') ok++;
            else if (verdict === 'error') error++;
            else warn++;
            rows.push({ name: name, license: license, verdict: verdict, note: noteFor(verdict, license) });
        });

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (error > 0 ? 'is-error' : (warn > 0 ? 'is-warn' : 'is-ok')) + '">' +
            '<div class="result-title">Project: ' + escapeHtml(project) + '</div>' +
            '<div class="result-detail">' + ok + ' compatible · ' + warn + ' review · ' + error + ' incompatible</div></div>';
        html += '</div>';

        html += '<table class="data-table" style="margin-top:12px"><thead><tr>' +
            '<th>Dependency</th><th>License</th><th>Verdict</th><th>Note</th></tr></thead><tbody>';
        rows.forEach((row) => {
            const cls = row.verdict === 'ok' ? 'status-valid'
                : (row.verdict === 'error' ? 'status-invalid' : 'status-repaired');
            html += '<tr><td>' + escapeHtml(row.name) + '</td>' +
                '<td class="mono">' + escapeHtml(row.license) + '</td>' +
                '<td><span class="status-badge ' + cls + '">' + row.verdict + '</span></td>' +
                '<td class="wrap">' + escapeHtml(row.note) + '</td></tr>';
        });
        html += '</tbody></table>';

        output.innerHTML = html;
        setStatus(ok + ' ok · ' + warn + ' review · ' + error + ' incompatible',
            error > 0 ? 'invalid' : (warn > 0 ? 'repaired' : 'valid'));
    }

    checkBtn.addEventListener('click', check);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">List dependency licenses to check compatibility.</p>';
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
