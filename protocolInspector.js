document.addEventListener('DOMContentLoaded', () => {
    const modeEl = document.getElementById('proto-mode');
    const formatEl = document.getElementById('proto-format');
    const inputEl = document.getElementById('proto-input');
    const runBtn = document.getElementById('btn-proto-run');
    const sampleBtn = document.getElementById('btn-proto-sample');
    const clearBtn = document.getElementById('btn-proto-clear');
    const statusEl = document.getElementById('proto-status');
    const output = document.getElementById('proto-output');
    if (!modeEl || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s == null ? '' : s));
    const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

    const SAMPLES = {
        http2: 'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n00001204000000000000010000100000030000006400040000ffff0000000401000000000000040800000000000000100000000d01050000000182868441084a0f2f8b7b6d3c4a00001100010000000168656c6c6f2066726f6d20485454502f32',
        http3: '0305015000071001040000d1d7001168656c6c6f2066726f6d20485454502f33',
        websocket: '81941122334459475f287e0255367e4f13137440602b72495630898401020304716b6d638885090807060ae0657f6c'
    };

    const FLAG_CLASS = { 'END_STREAM': 'valid', 'END_HEADERS': 'valid', 'ACK': 'valid' };

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function metaRow(label, value) {
        return '<div class="proto-meta-row"><span class="cert-label">' + esc(label) + '</span><span class="cert-mono">' + esc(value) + '</span></div>';
    }

    function details(frame) {
        let html = '';
        if (frame.flagNames && frame.flagNames.length) {
            html += '<div class="proto-flags">' + frame.flagNames.map((f) =>
                '<span class="proto-flag' + (FLAG_CLASS[f] ? ' is-valid' : '') + '">' + esc(f) + '</span>').join('') + '</div>';
        }
        if (frame.settings) {
            html += '<table class="proto-settings"><thead><tr><th>Setting</th><th>ID</th><th>Value</th></tr></thead><tbody>';
            frame.settings.forEach((s) => {
                html += '<tr><td>' + esc(s.name) + '</td><td class="cert-mono">0x' + s.id.toString(16) + '</td><td class="cert-mono">' + esc(s.value) + '</td></tr>';
            });
            html += '</tbody></table>';
        }
        if (frame.goaway) {
            html += '<div class="proto-meta">' + metaRow('Last stream', frame.goaway.lastStreamId) +
                metaRow('Error', frame.goaway.error) + (frame.goaway.debug ? metaRow('Debug', frame.goaway.debug) : '') + '</div>';
        }
        if (frame.rst) html += '<div class="proto-meta">' + metaRow('Error', frame.rst.error) + metaRow('Code', frame.rst.errorCode) + '</div>';
        if (frame.windowUpdate !== undefined) html += '<div class="proto-meta">' + metaRow('Increment', frame.windowUpdate) + '</div>';
        if (frame.priority) html += '<div class="proto-meta">' + metaRow('Depends on', frame.priority.dependsOn) +
            metaRow('Weight', frame.priority.weight) + metaRow('Exclusive', frame.priority.exclusive ? 'yes' : 'no') + '</div>';
        if (frame.ping) html += '<div class="proto-meta">' + metaRow('Payload', frame.ping) + '</div>';
        if (frame.closeCode !== undefined) html += '<div class="proto-meta">' + metaRow('Close code', frame.closeCode) +
            metaRow('Reason', frame.closeReason || '(none)') + '</div>';
        if (frame.text && frame.opcodeName === 'TEXT') html += '<pre class="proto-payload">' + esc(frame.text) + '</pre>';
        if (frame.preview && !(frame.opcodeName === 'TEXT')) {
            html += '<div class="proto-preview"><span class="cert-label">Bytes</span> <code>' + esc(frame.preview) + '</code></div>';
        }
        return html;
    }

    function render(result) {
        const frames = result.frames;
        const issueCount = result.issues.length;
        let html = '';
        if (issueCount) {
            html += '<div class="proto-issues">' + result.issues.map((i) =>
                '<div class="result-item is-warn">' + esc(i) + '</div>').join('') + '</div>';
        }
        if (!frames.length) {
            output.innerHTML = html + '<p class="table-empty">No frames decoded.</p>';
            return;
        }
        html += '<div class="proto-frames">';
        frames.forEach((f, i) => {
            const cls = f.typeName === 'DATA' ? ' is-data' : (f.typeName === 'HEADERS' ? ' is-headers' : (f.opcodeName ? ' is-ws' : ''));
            html += '<div class="proto-frame' + cls + '">';
            html += '<div class="proto-frame-head">';
            html += '<span class="proto-index">' + (i + 1) + '</span>';
            html += '<span class="proto-type">' + esc(f.typeName || f.opcodeName) + '</span>';
            html += '<span class="proto-frame-meta">' +
                (f.streamId !== undefined ? 'stream ' + f.streamId + ' · ' : '') +
                (f.length !== undefined ? f.length + ' bytes' : '') + '</span>';
            html += '</div>';
            html += '<div class="proto-summary">' + esc(f.summary || '') + '</div>';
            html += details(f);
            html += '</div>';
        });
        html += '</div>';
        output.innerHTML = html;
    }

    function inspect() {
        const mode = modeEl.value;
        const format = formatEl ? formatEl.value : 'auto';
        const text = inputEl.value;
        if (!text.trim()) {
            setStatus('Enter a capture', 'invalid');
            output.innerHTML = '<p class="table-empty">Paste hex or base64 frame bytes.</p>';
            return;
        }
        try {
            const result = ProtocolEngine.parse(mode, text, format);
            render(result);
            const bad = result.issues.length;
            setStatus(result.frames.length + ' frame(s)' + (bad ? ' • ' + bad + ' issue(s)' : ''), bad ? 'invalid' : 'valid');
        } catch (e) {
            setStatus('Parse failed', 'invalid');
            output.innerHTML = '<div class="result-item is-error">' + esc(e.message) + '</div>';
        }
    }

    function loadSample() {
        inputEl.value = SAMPLES[modeEl.value] || '';
        if (formatEl) formatEl.value = 'auto';
        setStatus('Sample loaded');
        inspect();
    }

    runBtn.addEventListener('click', inspect);
    sampleBtn.addEventListener('click', loadSample);
    clearBtn.addEventListener('click', () => {
        inputEl.value = '';
        output.innerHTML = '<p class="table-empty">Paste a frame capture and click Inspect.</p>';
        setStatus('Ready');
    });
    modeEl.addEventListener('change', () => {
        setStatus('Mode: ' + modeEl.options[modeEl.selectedIndex].text);
    });
    inputEl.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); inspect(); }
    });
});
