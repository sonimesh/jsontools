document.addEventListener('DOMContentLoaded', () => {
    const nameEl = document.getElementById('dns-name');
    const typeEl = document.getElementById('dns-type');
    const resolverEl = document.getElementById('dns-resolver');
    const lookupBtn = document.getElementById('btn-dns-lookup');
    const clearBtn = document.getElementById('btn-dns-clear');
    const statusEl = document.getElementById('dns-status');
    const output = document.getElementById('dns-output');
    if (!nameEl || !output) return;

    const esc = (s) => UIUtils.escapeHtml(String(s));
    const ALL_TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'SOA', 'CAA'];

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function normalizeName(value) {
        return String(value || '').trim()
            .replace(/^[a-z]+:\/\//i, '')
            .replace(/\/.*$/, '')
            .replace(/\.$/, '');
    }

    async function query(provider, name, type) {
        const key = name + '|' + type + '|' + provider;
        const cached = DNSEngine.cacheGet(key);
        if (cached) return { response: cached, cached: true };
        if (typeof fetch !== 'function') throw new Error('fetch() is unavailable');
        const url = DNSEngine.buildUrl(provider, name, type);
        const opts = {};
        const headers = DNSEngine.PROVIDERS[provider].headers;
        if (headers) opts.headers = headers;
        const res = await fetch(url, opts);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        const response = DNSEngine.normalize(json, DNSEngine.PROVIDERS[provider].name);
        DNSEngine.cacheSet(key, response);
        return { response: response, cached: false };
    }

    function recordRows(answer) {
        return answer.map((r) => '<div class="dns-row">' +
            '<span class="dns-type">' + esc(r.type) + '</span>' +
            '<span class="dns-rec-name">' + esc(r.name) + '</span>' +
            '<span class="dns-ttl">' + r.ttl + 's</span>' +
            '<span class="dns-data">' + esc(r.data) + '</span>' +
            '</div>').join('');
    }

    function render(name, typeList, providers, results) {
        let html = '<div class="dns-summary"><strong>' + esc(name) + '</strong>' +
            '<span class="muted">' + providers.map((p) => esc(DNSEngine.PROVIDERS[p].name)).join(' + ') +
            ' • ' + typeList.join(', ') + '</span></div>';

        typeList.forEach((type) => {
            const group = results.filter((r) => r.type === type);
            html += '<div class="dns-group"><div class="dns-group-title">' + esc(type) + '</div>';
            group.forEach((entry) => {
                const providerName = DNSEngine.PROVIDERS[entry.provider].name;
                if (entry.error) {
                    html += '<div class="result-item is-error"><strong>' + esc(providerName) + '</strong>: ' + esc(entry.error) + '</div>';
                    return;
                }
                const res = entry.response;
                if (!res.answer.length) {
                    html += '<div class="result-item is-info"><strong>' + esc(res.provider) + '</strong>: ' +
                        esc(res.statusText) + ' — no ' + esc(type) + ' records</div>';
                    return;
                }
                html += '<div class="dns-provider"><span class="dns-provider-name">' + esc(res.provider) +
                    (entry.fallbackFrom ? ' <span class="muted">(fallback from ' + esc(DNSEngine.PROVIDERS[entry.fallbackFrom].name) + ')</span>' : '') + '</span>' +
                    '<span class="dns-rcode">' + esc(res.statusText) + '</span>' +
                    '<span class="muted">' + res.answer.length + ' record(s)' +
                    (entry.cached ? ' · cached' : '') +
                    (res.authenticated ? ' • DNSSEC validated' : '') + '</span></div>';
                html += '<div class="dns-table">' + recordRows(res.answer) + '</div>';
            });

            if (group.length === 2 && !group.some((entry) => entry.error)) {
                const diff = DNSEngine.diffRecords(group[0].response.answer, group[1].response.answer);
                if (!diff.added.length && !diff.removed.length) {
                    html += '<div class="dns-same">Providers agree for ' + esc(type) + '.</div>';
                } else {
                    html += '<div class="dns-diff">';
                    diff.removed.forEach((r) => {
                        html += '<div class="dns-diff-line is-removed">− ' + esc(r.type + ' ' + r.name + ' ' + r.data) + '</div>';
                    });
                    diff.added.forEach((r) => {
                        html += '<div class="dns-diff-line is-added">+ ' + esc(r.type + ' ' + r.name + ' ' + r.data) + '</div>';
                    });
                    html += '</div>';
                }
            }
            html += '</div>';
        });

        output.innerHTML = html;
    }

    async function run() {
        const name = normalizeName(nameEl.value);
        if (!name) {
            output.innerHTML = '<p class="table-empty">Enter a domain name to query.</p>';
            setStatus('Enter a domain', 'invalid');
            return;
        }
        const typeList = typeEl.value === 'ALL' ? ALL_TYPES.slice() : [typeEl.value];
        const providers = resolverEl.value === 'both' ? ['google', 'cloudflare'] : [resolverEl.value];
        if (lookupBtn) lookupBtn.disabled = true;
        setStatus('Querying ' + providers.length + ' resolver(s)…');

        const results = [];
        const singleFallback = { google: 'cloudflare', cloudflare: 'google' };
        try {
            for (const type of typeList) {
                for (const provider of providers) {
                    try {
                        const q = await query(provider, name, type);
                        results.push({ type: type, provider: provider, response: q.response, cached: q.cached });
                    } catch (e) {
                        // Single-resolver mode: retry once with the other resolver.
                        const alt = providers.length === 1 ? singleFallback[provider] : null;
                        if (alt) {
                            try {
                                const q = await query(alt, name, type);
                                results.push({ type: type, provider: alt, response: q.response, cached: q.cached, fallbackFrom: provider });
                                continue;
                            } catch (e2) { /* both resolvers failed */ }
                        }
                        results.push({ type: type, provider: provider, error: e.message });
                    }
                }
            }
            render(name, typeList, providers, results);
            const unique = new Set();
            results.forEach((r) => {
                if (!r.response) return;
                r.response.answer.forEach((a) => unique.add(a.type + '|' + a.name + '|' + a.data));
            });
            const total = unique.size;
            const errors = results.filter((r) => r.error).length;
            if (errors === results.length) setStatus('Lookup failed', 'invalid');
            else if (total) setStatus(total + ' record(s)', 'valid');
            else setStatus('No records', 'repaired');
        } finally {
            if (lookupBtn) lookupBtn.disabled = false;
        }
    }

    if (lookupBtn) lookupBtn.addEventListener('click', run);
    nameEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            run();
        }
    });
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            nameEl.value = '';
            output.innerHTML = '<p class="table-empty">Enter a domain name to query.</p>';
            DNSEngine.clearCache();
            setStatus('Ready');
        });
    }
});
