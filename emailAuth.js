document.addEventListener('DOMContentLoaded', () => {
    const domainEl = document.getElementById('ea-domain');
    const selectorEl = document.getElementById('ea-selector');
    const fetchBtn = document.getElementById('btn-ea-fetch');
    const analyzeBtn = document.getElementById('btn-ea-analyze');
    const clearBtn = document.getElementById('btn-ea-clear');
    const statusEl = document.getElementById('ea-status');
    const output = document.getElementById('ea-output');
    const spfEl = document.getElementById('ea-spf-input');
    const dkimEl = document.getElementById('ea-dkim-input');
    const dmarcEl = document.getElementById('ea-dmarc-input');
    if (!spfEl || !dkimEl || !dmarcEl || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function issueList(issues) {
        if (!issues.length) return '<div class="ea-ok">No issues found.</div>';
        const icon = { error: '✖', warn: '⚠', info: 'ℹ' };
        return '<div class="ea-issues">' + issues.map((i) =>
            '<div class="result-item is-' + (i.level === 'warn' ? 'warn' : i.level === 'error' ? 'error' : 'info') + '">' +
            '<span class="ea-level">' + (icon[i.level] || '•') + '</span> ' + esc(i.msg) + '</div>'
        ).join('') + '</div>';
    }

    function card(title, valid, issues, body) {
        const badge = valid === null ? '<span class="status-badge">Not provided</span>' :
            '<span class="status-badge status-' + (valid ? 'valid' : 'invalid') + '">' + (valid ? 'Valid' : 'Invalid') + '</span>';
        return '<div class="ea-card"><div class="ea-card-head"><span class="ea-card-title">' + esc(title) + '</span>' + badge + '</div>' +
            body + issueList(issues) + '</div>';
    }

    function firstRecord(text, prefix) {
        const lines = String(text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const matches = lines.filter((l) => new RegExp('^' + prefix, 'i').test(l));
        return { record: matches[0] || '', count: matches.length, lines: lines };
    }

    function analyze() {
        const spf = firstRecord(spfEl.value, 'v=spf1');
        const dkim = firstRecord(dkimEl.value, 'v=DKIM1');
        const dmarc = firstRecord(dmarcEl.value, 'v=DMARC1');

        let html = '';

        if (spf.record) {
            const parsed = DNSEngine.parseSpf(spf.record);
            if (spf.count > 1) parsed.issues.unshift({ level: 'error', msg: 'Multiple SPF records are published; only one is allowed.' });
            const mechs = parsed.mechanisms.map((m) =>
                '<span class="ea-chip" title="' + esc(m.raw) + '">' + esc(m.raw) + '</span>').join('');
            html += card('SPF', parsed.valid, parsed.issues,
                '<div class="ea-meta">' + parsed.lookups + ' DNS lookup(s) of 10' +
                (parsed.redirect ? ' • redirect=' + esc(parsed.redirect) : '') + '</div>' +
                '<div class="ea-chips">' + mechs + '</div>');
        } else {
            html += card('SPF', null, [], '<div class="muted">Paste a TXT record starting with v=spf1, or fetch by domain.</div>');
        }

        if (dkim.record) {
            const parsed = DNSEngine.parseDkim(dkim.record);
            if (dkim.count > 1) parsed.issues.unshift({ level: 'warn', msg: 'Multiple DKIM keys at this selector.' });
            html += card('DKIM', parsed.valid, parsed.issues,
                '<div class="ea-meta">key type: ' + esc(parsed.keyType || 'rsa') +
                (parsed.keyBits ? ' • ' + parsed.keyBits + ' bits' : '') +
                (parsed.tags.s ? ' • selector: ' + esc(parsed.tags.s) : '') + '</div>');
        } else {
            html += card('DKIM', null, [], '<div class="muted">Paste a key record (v=DKIM1; …) or fetch by domain + selector.</div>');
        }

        if (dmarc.record) {
            const parsed = DNSEngine.parseDmarc(dmarc.record);
            const t = parsed.tags;
            html += card('DMARC', parsed.valid, parsed.issues,
                '<div class="ea-meta">policy: <strong>' + esc(t.p || '—') + '</strong>' +
                (t.pct ? ' • pct=' + esc(t.pct) : '') +
                (t.rua ? ' • rua=' + esc(t.rua) : '') +
                (t.adkim ? ' • adkim=' + esc(t.adkim) : '') +
                (t.aspf ? ' • aspf=' + esc(t.aspf) : '') + '</div>');
        } else {
            html += card('DMARC', null, [], '<div class="muted">Paste a TXT record starting with v=DMARC1, or fetch by domain.</div>');
        }

        output.innerHTML = html;
        const provided = [spf.record, dkim.record, dmarc.record].filter(Boolean).length;
        const invalid = [spf.record ? DNSEngine.parseSpf(spf.record).valid : true,
            dkim.record ? DNSEngine.parseDkim(dkim.record).valid : true,
            dmarc.record ? DNSEngine.parseDmarc(dmarc.record).valid : true].filter((v) => !v).length;
        setStatus(provided + '/3 records • ' + invalid + ' invalid', invalid ? 'invalid' : provided ? 'valid' : 'repaired');
    }

    async function fetchRecords() {
        const domain = String(domainEl.value || '').trim()
            .replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').replace(/\.$/, '');
        if (!domain) { setStatus('Enter a domain', 'invalid'); return; }
        if (typeof fetch !== 'function') { setStatus('fetch() is unavailable', 'invalid'); return; }
        const selector = String(selectorEl.value || 'default').trim() || 'default';
        if (fetchBtn) fetchBtn.disabled = true;
        setStatus('Fetching DNS TXT records…');

        async function txt(name) {
            const url = DNSEngine.buildUrl('google', name, 'TXT');
            const res = await fetch(url);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const json = await res.json();
            return DNSEngine.normalize(json, 'Google');
        }

        try {
            const [domainRes, dmarcRes, dkimRes] = await Promise.all([
                txt(domain).catch((e) => ({ error: e })),
                txt('_dmarc.' + domain).catch((e) => ({ error: e })),
                txt(selector + '._domainkey.' + domain).catch((e) => ({ error: e }))
            ]);

            function pick(res, prefix) {
                if (!res || res.error || !res.answer) return { text: '', count: 0 };
                const vals = res.answer.map((r) => DNSEngine.txtValue(r.data))
                    .filter((v) => new RegExp('^' + prefix, 'i').test(v));
                return { text: vals[0] || '', count: vals.length };
            }

            const spf = pick(domainRes, 'v=spf1');
            const dkim = pick(dkimRes, 'v=DKIM1');
            const dmarc = pick(dmarcRes, 'v=DMARC1');
            spfEl.value = spf.text;
            dkimEl.value = dkim.text;
            dmarcEl.value = dmarc.text;
            analyze();
            const found = [spf.text, dkim.text, dmarc.text].filter(Boolean).length;
            setStatus('Fetched ' + found + '/3 records for ' + domain, found ? 'valid' : 'repaired');
            if (spf.count > 1) setStatus('Fetched — multiple SPF records found', 'invalid');
        } catch (e) {
            setStatus('Fetch failed: ' + e.message, 'invalid');
        } finally {
            if (fetchBtn) fetchBtn.disabled = false;
        }
    }

    if (fetchBtn) fetchBtn.addEventListener('click', fetchRecords);
    if (analyzeBtn) analyzeBtn.addEventListener('click', analyze);
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            spfEl.value = '';
            dkimEl.value = '';
            dmarcEl.value = '';
            output.innerHTML = '<p class="table-empty">Analyze SPF, DKIM and DMARC records.</p>';
            setStatus('Ready');
        });
    }
    if (domainEl) {
        domainEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                fetchRecords();
            }
        });
    }
});
