document.addEventListener('DOMContentLoaded', () => {
    const sides = {
        a: {
            name: document.getElementById('dns-diff-name-a'),
            resolver: document.getElementById('dns-diff-resolver-a'),
            type: document.getElementById('dns-diff-type-a'),
            button: document.getElementById('btn-dns-diff-fetch-a'),
            input: document.getElementById('dns-diff-input-a')
        },
        b: {
            name: document.getElementById('dns-diff-name-b'),
            resolver: document.getElementById('dns-diff-resolver-b'),
            type: document.getElementById('dns-diff-type-b'),
            button: document.getElementById('btn-dns-diff-fetch-b'),
            input: document.getElementById('dns-diff-input-b')
        }
    };
    const runBtn = document.getElementById('btn-dns-diff-run');
    const clearBtn = document.getElementById('btn-dns-diff-clear');
    const statusEl = document.getElementById('dns-diff-status');
    const output = document.getElementById('dns-diff-output');
    if (!sides.a.input || !sides.b.input || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function coerce(record) {
        if (!record || typeof record !== 'object') return null;
        return {
            type: DNSEngine.typeName(record.type),
            name: String(record.name == null ? '' : record.name).replace(/\.$/, ''),
            data: String(record.data == null ? '' : record.data)
        };
    }

    function parseRecords(text) {
        const raw = String(text == null ? '' : text).trim();
        if (!raw) return [];
        try {
            const json = JSON.parse(raw);
            if (Array.isArray(json)) return json.map(coerce).filter(Boolean);
            if (json && Array.isArray(json.Answer)) return json.Answer.map(coerce).filter(Boolean);
            if (json && Array.isArray(json.answer)) return json.answer.map(coerce).filter(Boolean);
        } catch (e) { /* fall through to zone-style parsing */ }

        const out = [];
        raw.split(/\n+/).forEach((line) => {
            const toks = line.trim().split(/\s+/).filter(Boolean);
            if (!toks.length) return;
            const name = toks[0].replace(/\.$/, '');
            let typeIdx = -1;
            for (let i = 1; i < toks.length; i++) {
                if (DNSEngine.TYPES[toks[i].toUpperCase()]) { typeIdx = i; break; }
            }
            if (typeIdx === -1) {
                out.push({ type: '?', name: name, data: toks.slice(1).join(' ') });
                return;
            }
            out.push({
                type: toks[typeIdx].toUpperCase(),
                name: name,
                data: toks.slice(typeIdx + 1).join(' ')
            });
        });
        return out;
    }

    async function fetchSide(key) {
        const side = sides[key];
        const name = String(side.name.value || '').trim()
            .replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').replace(/\.$/, '');
        if (!name) { setStatus('Enter a domain for side ' + key.toUpperCase(), 'invalid'); return; }
        if (typeof fetch !== 'function') { setStatus('fetch() is unavailable', 'invalid'); return; }
        if (side.button) side.button.disabled = true;
        setStatus('Fetching side ' + key.toUpperCase() + '…');
        try {
            const url = DNSEngine.buildUrl(side.resolver.value, name, side.type.value);
            const opts = {};
            const headers = DNSEngine.PROVIDERS[side.resolver.value].headers;
            if (headers) opts.headers = headers;
            const res = await fetch(url, opts);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const json = await res.json();
            const normalized = DNSEngine.normalize(json, DNSEngine.PROVIDERS[side.resolver.value].name);
            side.input.value = JSON.stringify(normalized.answer, null, 2);
            setStatus('Fetched ' + normalized.answer.length + ' record(s) for ' + key.toUpperCase(), 'valid');
        } catch (e) {
            setStatus('Fetch failed: ' + e.message, 'invalid');
        } finally {
            if (side.button) side.button.disabled = false;
        }
    }

    function render(list, label, cls) {
        if (!list.length) return '<div class="dns-diff-empty">No ' + label + ' records.</div>';
        return '<div class="dns-diff-list ' + cls + '">' + list.map((r) =>
            '<div class="dns-diff-line"><span class="dns-type">' + esc(r.type) + '</span>' +
            '<span class="dns-rec-name">' + esc(r.name) + '</span>' +
            '<span class="dns-data">' + esc(r.data) + '</span></div>'
        ).join('') + '</div>';
    }

    function run() {
        const left = parseRecords(sides.a.input.value);
        const right = parseRecords(sides.b.input.value);
        if (!left.length && !right.length) {
            output.innerHTML = '<p class="table-empty">Fill at least one side with records or fetch a domain.</p>';
            setStatus('No records', 'invalid');
            return;
        }
        const diff = DNSEngine.diffRecords(left, right);
        let html = '<div class="dns-summary"><span class="muted">Side A: ' + left.length + ' record(s) • Side B: ' +
            right.length + ' record(s) • Identical: ' + diff.same + '</span></div>';
        html += '<div class="dns-group"><div class="dns-group-title">Only in A (removed) — ' + diff.removed.length + '</div>' +
            render(diff.removed, 'removed', 'is-removed') + '</div>';
        html += '<div class="dns-group"><div class="dns-group-title">Only in B (added) — ' + diff.added.length + '</div>' +
            render(diff.added, 'added', 'is-added') + '</div>';
        output.innerHTML = html;
        if (!diff.added.length && !diff.removed.length) setStatus('Identical record sets', 'valid');
        else setStatus(diff.added.length + ' added, ' + diff.removed.length + ' removed', 'repaired');
    }

    Object.keys(sides).forEach((key) => {
        const side = sides[key];
        if (side.button) side.button.addEventListener('click', () => fetchSide(key));
        if (side.name) {
            side.name.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    fetchSide(key);
                }
            });
        }
    });
    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            Object.keys(sides).forEach((key) => { sides[key].input.value = ''; sides[key].name.value = ''; });
            output.innerHTML = '<p class="table-empty">Fetch or paste two record sets, then compare.</p>';
            setStatus('Ready');
        });
    }
});
