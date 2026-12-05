document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('conflict-input');
    const output = document.getElementById('conflict-output');
    const statusEl = document.getElementById('conflict-status');
    const parseBtn = document.getElementById('btn-conflict-parse');
    const oursBtn = document.getElementById('btn-conflict-ours');
    const theirsBtn = document.getElementById('btn-conflict-theirs');
    const clearBtn = document.getElementById('btn-conflict-clear');
    if (!input || !output || !statusEl || !parseBtn) return;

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

    function parseConflicts(text) {
        const lines = text.split('\n');
        const segments = [];
        let buffer = [];
        let conflict = null;
        let section = null;
        let conflicts = 0;
        let malformed = 0;

        function flush() {
            if (buffer.length) {
                segments.push({ type: 'text', lines: buffer });
                buffer = [];
            }
        }

        function close(valid) {
            if (!conflict) return;
            if (!valid) malformed++;
            segments.push(conflict);
            conflicts++;
            conflict = null;
            section = null;
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/^<{7}/.test(line)) {
                if (conflict) close(false);
                flush();
                conflict = {
                    type: 'conflict',
                    start: i + 1,
                    end: i + 1,
                    ours: [],
                    base: [],
                    theirs: [],
                    oursLabel: line.replace(/^<{7}/, '').trim(),
                    baseLabel: '',
                    theirsLabel: '',
                    hasBase: false,
                    valid: false
                };
                section = 'ours';
            } else if (/^\|{7}/.test(line) && conflict) {
                conflict.hasBase = true;
                conflict.baseLabel = line.replace(/^\|{7}/, '').trim();
                section = 'base';
            } else if (/^={7}/.test(line) && conflict) {
                section = 'theirs';
            } else if (/^>{7}/.test(line) && conflict) {
                conflict.theirsLabel = line.replace(/^>{7}/, '').trim();
                conflict.end = i + 1;
                conflict.valid = true;
                close(true);
            } else if (conflict) {
                conflict[section].push(line);
            } else {
                buffer.push(line);
            }
        }

        if (conflict) {
            conflict.end = lines.length;
            close(false);
        }
        flush();

        return { segments: segments, conflicts: conflicts, malformed: malformed };
    }

    function side(kind, label, lines) {
        return '<div class="conflict-side conflict-' + kind + '">' +
            '<div class="conflict-label">' + escapeHtml(label) + '</div>' +
            '<pre class="preview-box mono">' + escapeHtml(lines.join('\n')) + '</pre></div>';
    }

    function visualize() {
        const text = input.value;
        if (!text) {
            output.innerHTML = '<p class="table-empty">Paste text containing conflict markers.</p>';
            setStatus('Awaiting Input', '');
            return;
        }

        const parsed = parseConflicts(text);
        if (parsed.conflicts === 0) {
            output.innerHTML = '<p class="table-empty">No merge conflict markers found.</p>';
            setStatus('Clean', 'valid');
            return;
        }

        let html = '<div class="result-list"><div class="result-item ' +
            (parsed.malformed ? 'is-error' : 'is-warn') + '">' +
            '<div class="result-title">' + parsed.conflicts + ' conflict block' +
            (parsed.conflicts === 1 ? '' : 's') + '</div>' +
            '<div class="result-detail">' + (parsed.malformed
                ? parsed.malformed + ' malformed block(s) — missing markers'
                : 'All blocks have balanced markers') + '</div></div></div>';

        const blocks = parsed.segments.filter((seg) => seg.type === 'conflict');
        blocks.forEach((block, index) => {
            html += '<div class="conflict-block">';
            html += '<div class="result-title">Conflict ' + (index + 1) +
                ' · lines ' + block.start + '–' + block.end +
                (block.valid ? '' : ' · malformed') + '</div>';
            html += side('ours', block.oursLabel || 'ours', block.ours);
            if (block.hasBase) html += side('base', block.baseLabel || 'base', block.base);
            html += side('theirs', block.theirsLabel || 'theirs', block.theirs);
            html += '</div>';
        });

        output.innerHTML = html;
        setStatus(parsed.conflicts + ' conflict' + (parsed.conflicts === 1 ? '' : 's'),
            parsed.malformed ? 'invalid' : 'repaired');
    }

    function resolve(mode) {
        const text = input.value;
        if (!text) {
            setStatus('Awaiting Input', '');
            return;
        }
        const parsed = parseConflicts(text);
        if (parsed.conflicts === 0) {
            output.innerHTML = '<p class="table-empty">No merge conflict markers found.</p>';
            setStatus('Nothing to resolve', 'valid');
            return;
        }

        const lines = [];
        parsed.segments.forEach((seg) => {
            if (seg.type === 'text') lines.push.apply(lines, seg.lines);
            else lines.push.apply(lines, mode === 'ours' ? seg.ours : seg.theirs);
        });
        const resolved = lines.join('\n');

        output.innerHTML = '<div class="result-list"><div class="result-item is-ok">' +
            '<div class="result-title">Resolved using ' + mode + '</div>' +
            '<div class="result-detail">' + parsed.conflicts + ' block(s) collapsed · copied to clipboard</div></div></div>' +
            '<pre class="preview-box mono">' + escapeHtml(resolved) + '</pre>';

        setStatus('Resolved · ' + mode, 'valid');
        UIUtils.copyToClipboard(resolved, mode === 'ours' ? oursBtn : theirsBtn);
    }

    parseBtn.addEventListener('click', visualize);
    if (oursBtn) oursBtn.addEventListener('click', () => resolve('ours'));
    if (theirsBtn) theirsBtn.addEventListener('click', () => resolve('theirs'));

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.innerHTML = '<p class="table-empty">Paste conflict markers to visualize them.</p>';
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
