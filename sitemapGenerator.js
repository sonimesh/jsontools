/* Sitemap Generator — builds an XML sitemap from a list of URLs, fully client-side */
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('sitemap-input');
    const output = document.getElementById('sitemap-output');
    const statusEl = document.getElementById('sitemap-status');
    const freqEl = document.getElementById('sitemap-changefreq');
    const priorityEl = document.getElementById('sitemap-priority');
    const lastmodEl = document.getElementById('sitemap-lastmod');
    const maxPagesEl = document.getElementById('sitemap-maxpages');
    const sourceEl = document.getElementById('sitemap-source');
    const proxyEl = document.getElementById('sitemap-proxy');
    const fileEl = document.getElementById('sitemap-file');
    const pasteEl = document.getElementById('sitemap-paste');
    const xmlEl = document.getElementById('sitemap-xml');
    const generateBtn = document.getElementById('btn-sitemap-generate');
    const importBtn = document.getElementById('btn-sitemap-import');
    const crawlBtn = document.getElementById('btn-sitemap-crawl');
    const cancelBtn = document.getElementById('btn-sitemap-cancel');
    const discoverBtn = document.getElementById('btn-sitemap-discover');
    const builtinProxyBtn = document.getElementById('btn-sitemap-builtin-proxy');
    const extractBtn = document.getElementById('btn-sitemap-extract');
    const clearBtn = document.getElementById('btn-sitemap-clear');
    const copyBtn = document.getElementById('btn-sitemap-copy');
    const downloadBtn = document.getElementById('btn-sitemap-download');
    const store = (typeof StateStore !== 'undefined' && StateStore) ? StateStore : null;

    if (!input || !output || !statusEl || !generateBtn) return;

    const FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];
    const EMPTY = '—';
    const COMMON_SITEMAP_PATHS = ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml', '/wp-sitemap.xml', '/sitemap/sitemap.xml', '/sitemap1.xml'];
    const SITEMAP_RE = /<urlset[\s>]|<sitemapindex[\s>]/i;
    const FETCH_TIMEOUT_MS = 15000;
    const BUILTIN_PROXY = 'https://devtools-gamma.vercel.app/api/fetch?url={url}';
    let crawlCancelled = false;
    let crawlController = null;
    const ASSET_RE = /\.(?:jpe?g|png|gif|svg|webp|avif|bmp|ico|css|js|mjs|json|xml|rss|atom|pdf|zip|gz|tgz|rar|7z|mp4|webm|mov|avi|mp3|wav|ogg|woff2?|ttf|otf|eot)$/i;

    // Capture realm-sensitive globals at init so async continuations stay safe.
    const Parser = (typeof window !== 'undefined' && window.DOMParser)
        ? window.DOMParser
        : (typeof DOMParser !== 'undefined' ? DOMParser : null);
    const UrlCtor = (typeof window !== 'undefined' && window.URL)
        ? window.URL
        : (typeof URL !== 'undefined' ? URL : null);
    const FileReaderCtor = (typeof window !== 'undefined' && window.FileReader)
        ? window.FileReader
        : (typeof FileReader !== 'undefined' ? FileReader : null);
    const fetchFn = (typeof window !== 'undefined' && typeof window.fetch === 'function')
        ? window.fetch.bind(window)
        : (typeof fetch === 'function' ? fetch : null);

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
        scheduleSave();
    }

    // --- Workspace persistence (IndexedDB via StateStore, no-op without it) ---
    let saveTimer = null;

    function saveWorkspace() {
        if (!store) return;
        const state = {
            input: input.value,
            output: output.textContent === EMPTY ? '' : output.textContent,
            source: sourceEl ? sourceEl.value : '',
            proxy: proxyEl ? proxyEl.value : '',
            max: maxPagesEl ? maxPagesEl.value : ''
        };
        if (!state.input && !state.output) {
            store.del('sitemap');
            return;
        }
        store.set('sitemap', state);
    }

    function scheduleSave() {
        if (!store) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(saveWorkspace, 600);
    }

    function restoreWorkspace() {
        if (!store) return;
        store.get('sitemap').then(function (saved) {
            if (!saved || typeof saved !== 'object') return;
            if (saved.input) input.value = saved.input;
            if (saved.output) output.textContent = saved.output;
            if (saved.source && sourceEl) sourceEl.value = saved.source;
            if (saved.proxy && proxyEl) proxyEl.value = saved.proxy;
            if (saved.max && maxPagesEl) maxPagesEl.value = saved.max;
            if (saved.input || saved.output) setStatus('Restored from last session', 'repaired');
        }).catch(function () { /* ignore */ });
    }

    function escapeXml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function normalizeUrl(raw) {
        let value = raw.trim();
        if (!value) return null;

        const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
        if (!hasScheme) {
            if (!/^[^\s/]+\.[^\s/]+/.test(value)) return null;
            value = 'https://' + value;
        }

        let parsed;
        try {
            parsed = new UrlCtor(value);
        } catch (err) {
            return null;
        }

        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname) return null;

        parsed.hash = '';
        return parsed.href;
    }

    function buildSitemap(urls, freq, priority, lastmod) {
        const priorityText = priority.toFixed(1);
        const parts = [];
        parts.push('<?xml version="1.0" encoding="UTF-8"?>');
        parts.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
        urls.forEach((url) => {
            parts.push('  <url>');
            parts.push('    <loc>' + escapeXml(url) + '</loc>');
            if (lastmod) parts.push('    <lastmod>' + escapeXml(lastmod) + '</lastmod>');
            parts.push('    <changefreq>' + freq + '</changefreq>');
            parts.push('    <priority>' + priorityText + '</priority>');
            parts.push('  </url>');
        });
        parts.push('</urlset>');
        return parts.join('\n');
    }

    function generate() {
        const lines = input.value.split(/\r?\n/);
        const urls = [];
        const seen = new Set();
        let skipped = 0;

        lines.forEach((line) => {
            const raw = line.trim();
            if (!raw || raw.charAt(0) === '#') return;
            const normalized = normalizeUrl(raw);
            if (!normalized) {
                skipped++;
                return;
            }
            if (seen.has(normalized)) return;
            seen.add(normalized);
            urls.push(normalized);
        });

        if (urls.length === 0) {
            output.textContent = EMPTY;
            setStatus(skipped > 0 ? 'No valid URLs' : 'Awaiting Input', 'invalid');
            return;
        }

        const freq = FREQS.indexOf(freqEl.value) !== -1 ? freqEl.value : 'weekly';
        let priority = parseFloat(priorityEl.value);
        if (!isFinite(priority)) priority = 0.5;
        priority = Math.max(0, Math.min(1, priority));
        const lastmod = lastmodEl && lastmodEl.value ? lastmodEl.value : '';

        output.textContent = buildSitemap(urls, freq, priority, lastmod);

        const noun = urls.length === 1 ? 'URL' : 'URLs';
        if (skipped > 0) {
            setStatus(urls.length + ' ' + noun + ' · ' + skipped + ' skipped', 'repaired');
        } else {
            setStatus(urls.length + ' ' + noun, 'valid');
        }
    }

    function clearAll() {
        input.value = '';
        output.textContent = EMPTY;
        setStatus('Awaiting Input', '');
        input.focus();
    }

    function firstText(parent, tag) {
        const nodes = parent.getElementsByTagName(tag);
        if (!nodes.length) return '';
        return (nodes[0].textContent || '').trim();
    }

    function parseSitemap(text) {
        if (!Parser) return { kind: 'unknown', locs: [] };
        let doc;
        try {
            doc = new Parser().parseFromString(text, 'application/xml');
        } catch (err) {
            return { kind: 'unknown', locs: [] };
        }
        if (!doc || !doc.documentElement) return { kind: 'unknown', locs: [] };
        if (doc.getElementsByTagName('parsererror').length) return { kind: 'unknown', locs: [] };

        const rootTag = doc.documentElement.nodeName.toLowerCase();
        if (rootTag === 'sitemapindex') {
            const children = Array.from(doc.getElementsByTagName('sitemap'))
                .map((node) => firstText(node, 'loc'))
                .filter(Boolean);
            return { kind: 'sitemapindex', locs: children };
        }

        const locs = Array.from(doc.getElementsByTagName('url'))
            .map((node) => firstText(node, 'loc'))
            .filter(Boolean);
        return { kind: 'urlset', locs };
    }

    function proxyTemplate() {
        return proxyEl ? proxyEl.value.trim() : '';
    }

    function buildProxyUrl(target) {
        const tpl = proxyTemplate();
        if (!tpl) return null;
        if (tpl.indexOf('{url}') !== -1) return tpl.split('{url}').join(encodeURIComponent(target));
        if (tpl.indexOf('{rawurl}') !== -1) return tpl.split('{rawurl}').join(target);
        if (/[?&]url=$/.test(tpl)) return tpl + encodeURIComponent(target);
        return tpl + (tpl.indexOf('?') === -1 ? '?' : '&') + 'url=' + encodeURIComponent(target);
    }

    async function timedFetch(url, options, externalSignal) {
        if (externalSignal && externalSignal.aborted) throw new Error('Aborted');
        if (typeof AbortController !== 'function') return fetchFn(url, options);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
        const onAbort = () => controller.abort();
        if (externalSignal && typeof externalSignal.addEventListener === 'function') {
            externalSignal.addEventListener('abort', onAbort);
        }
        try {
            const opts = Object.assign({}, options, { signal: controller.signal });
            return await fetchFn(url, opts);
        } finally {
            clearTimeout(timer);
            if (externalSignal && typeof externalSignal.removeEventListener === 'function') {
                externalSignal.removeEventListener('abort', onAbort);
            }
        }
    }

    async function responseToText(response, url) {
        const contentType = (response.headers && typeof response.headers.get === 'function')
            ? (response.headers.get('content-type') || '')
            : '';
        const looksGzipped = /gzip|\.gz(?:\?|$)/i.test(contentType) || /\.gz(?:\?|$)/i.test(url);
        if (!looksGzipped || typeof response.arrayBuffer !== 'function') {
            return response.text();
        }

        const bytes = new Uint8Array(await response.arrayBuffer());
        const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
        if (isGzip && typeof DecompressionStream === 'function' && typeof TextDecoder === 'function') {
            try {
                const decompressor = new DecompressionStream('gzip');
                const writer = decompressor.writable.getWriter();
                await writer.write(bytes);
                await writer.close();
                const reader = decompressor.readable.getReader();
                const chunks = [];
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    if (value) chunks.push(value);
                }
                let total = 0;
                chunks.forEach((chunk) => { total += chunk.length; });
                const out = new Uint8Array(total);
                let offset = 0;
                chunks.forEach((chunk) => { out.set(chunk, offset); offset += chunk.length; });
                return new TextDecoder().decode(out);
            } catch (err) {
                // Fall through to a raw decode; validation will reject garbage.
            }
        }
        return new TextDecoder().decode(bytes);
    }

    function isRetryableStatus(response) {
        return !!response && (response.status === 429 || response.status === 408 || response.status >= 500);
    }

    async function fetchTextWithFallback(target, accept, validate) {
        const proxy = buildProxyUrl(target);
        const attempts = [];
        if (proxy) attempts.push(proxy);
        attempts.push('/api/fetch?url=' + encodeURIComponent(target));
        attempts.push(target);

        const options = { headers: { Accept: accept } };
        let lastError = null;
        let sawPage = false;
        for (const url of attempts) {
            try {
                let response = await timedFetch(url, options);
                if (isRetryableStatus(response)) {
                    await new Promise((resolve) => setTimeout(resolve, 350));
                    response = await timedFetch(url, options);
                }
                if (!response || !response.ok) {
                    lastError = new Error('HTTP ' + (response ? response.status : 'error'));
                    continue;
                }
                const text = await responseToText(response, url);
                if (validate && !validate(text)) {
                    sawPage = true;
                    lastError = new Error('Not a sitemap');
                    continue;
                }
                return text;
            } catch (err) {
                lastError = err;
            }
        }

        if (sawPage) {
            const err = new Error('Not a sitemap');
            err.code = 'NOT_SITEMAP';
            throw err;
        }
        throw lastError || new Error('Fetch failed');
    }

    async function fetchSitemapText(target) {
        return fetchTextWithFallback(target, 'application/xml,text/xml,text/plain', (text) => SITEMAP_RE.test(text));
    }

    async function fetchPlainText(target) {
        return fetchTextWithFallback(target, 'text/plain,text/html,*/*', null);
    }

    function isSitemapPath(pathname) {
        return /sitemap[^/]*\.xml$/i.test(pathname) || /\/sitemaps?\//i.test(pathname);
    }

    function sitemapsFromRobots(text, base) {
        const out = [];
        const seen = new Set();
        String(text).split(/\r?\n/).forEach((line) => {
            const match = line.match(/^\s*sitemap\s*:\s*(\S+)/i);
            if (!match) return;
            try {
                const href = new UrlCtor(match[1], base).href;
                if (seen.has(href)) return;
                seen.add(href);
                out.push(href);
            } catch (err) {
                // Ignore malformed robots.txt entries.
            }
        });
        return out;
    }

    function sitemapsFromHtml(html, base) {
        const out = [];
        if (!Parser) return out;
        let doc;
        try {
            doc = new Parser().parseFromString(String(html), 'text/html');
        } catch (err) {
            return out;
        }
        if (!doc) return out;
        const links = Array.from(doc.querySelectorAll('link[href]'));
        links.forEach((link) => {
            const rel = (link.getAttribute('rel') || '').toLowerCase().split(/\s+/);
            const type = (link.getAttribute('type') || '').toLowerCase();
            if (!rel.includes('sitemap') && !type.includes('sitemap')) return;
            try {
                const href = new UrlCtor(link.getAttribute('href'), base).href;
                if (out.indexOf(href) === -1) out.push(href);
            } catch (err) {
                // Ignore malformed href attributes.
            }
        });
        return out;
    }

    async function crawlViaBackend(start, maxPages, signal) {
        try {
            const endpoint = '/api/crawl?url=' + encodeURIComponent(start) + '&max=' + maxPages;
            const options = { headers: { Accept: 'application/json' } };
            if (signal) options.signal = signal;
            const response = await fetchFn(endpoint, options);
            if (!response) return null;
            if (response.status >= 500) {
                return { __error: 'Crawl service HTTP ' + response.status };
            }
            if (!response.ok) return null;
            const data = await response.json();
            if (!data || !Array.isArray(data.urls) || data.urls.length === 0) return null;
            return data;
        } catch (err) {
            return null;
        }
    }

    async function collectFromSitemap(source, depth, visited, acc) {
        if (depth > 5) return;
        const url = normalizeUrl(source);
        if (!url || visited.has(url)) return;
        visited.add(url);

        const text = await fetchSitemapText(url);
        const parsed = parseSitemap(text);

        if (parsed.kind === 'sitemapindex') {
            const children = parsed.locs;
            const concurrency = 4;
            for (let i = 0; i < children.length; i += concurrency) {
                const chunk = children.slice(i, i + concurrency);
                await Promise.all(chunk.map(async (child) => {
                    try {
                        await collectFromSitemap(child, depth + 1, visited, acc);
                    } catch (err) {
                        // Skip unreachable child sitemaps (often CORS-blocked) and keep going.
                    }
                }));
            }
        } else {
            for (const loc of parsed.locs) acc.push(loc);
        }
    }

    function applyImported(locs) {
        const unique = [];
        const seen = new Set();
        locs.forEach((raw) => {
            const normalized = normalizeUrl(raw);
            if (!normalized || seen.has(normalized)) return;
            seen.add(normalized);
            unique.push(normalized);
        });

        if (unique.length === 0) {
            setStatus('No URLs found in sitemap', 'invalid');
            return 0;
        }

        input.value = unique.join('\n');
        generate();
        setStatus(unique.length + ' URLs imported', 'valid');
        return unique.length;
    }

    async function importSitemap() {
        const source = sourceEl ? sourceEl.value.trim() : '';
        if (!source) {
            setStatus('Enter a sitemap URL', 'invalid');
            return;
        }
        if (!fetchFn) {
            setStatus('Import not supported here', 'invalid');
            return;
        }

        setStatus('Importing…', '');
        if (importBtn) importBtn.disabled = true;
        try {
            const acc = [];
            await collectFromSitemap(source, 0, new Set(), acc);
            applyImported(acc);
        } catch (err) {
            if (err && err.code === 'NOT_SITEMAP') {
                setStatus('That URL is a web page — use Crawl', 'invalid');
                return;
            }
            if (pasteEl) pasteEl.open = true;
            if (xmlEl) xmlEl.focus();
            setStatus('Fetch blocked — paste XML or Upload .xml', 'invalid');
        } finally {
            if (importBtn) importBtn.disabled = false;
        }
    }

    async function discoverSitemap() {
        const source = sourceEl ? sourceEl.value.trim() : '';
        if (!source) {
            setStatus('Enter a site URL', 'invalid');
            return;
        }
        if (!fetchFn || !Parser) {
            setStatus('Discovery not supported here', 'invalid');
            return;
        }

        let start = normalizeUrl(source);
        if (!start) {
            setStatus('Enter a valid site URL', 'invalid');
            return;
        }

        let parsedStart;
        try {
            parsedStart = new UrlCtor(start);
        } catch (err) {
            setStatus('Enter a valid site URL', 'invalid');
            return;
        }

        const origin = parsedStart.origin;
        const sourceIsSitemap = isSitemapPath(parsedStart.pathname);
        const primary = [];
        const fallback = [];
        const candidateSeen = new Set();

        function addCandidate(list, value) {
            try {
                const href = new UrlCtor(value, origin).href;
                if (candidateSeen.has(href)) return;
                candidateSeen.add(href);
                list.push(href);
            } catch (err) {
                // Ignore malformed candidates.
            }
        }

        if (sourceIsSitemap) {
            addCandidate(primary, start);
        } else {
            try {
                const robots = await fetchPlainText(origin + '/robots.txt');
                sitemapsFromRobots(robots, origin).forEach((href) => addCandidate(primary, href));
            } catch (err) {
                // robots.txt is optional; common paths below still get tried.
            }
            addCandidate(fallback, new UrlCtor('sitemap.xml', start).href);
        }
        COMMON_SITEMAP_PATHS.forEach((path) => addCandidate(fallback, origin + path));

        setStatus('Discovering sitemap…', '');
        if (discoverBtn) discoverBtn.disabled = true;

        const visited = new Set();
        const acc = [];
        try {
            for (const candidate of primary) {
                try {
                    await collectFromSitemap(candidate, 0, visited, acc);
                } catch (err) {
                    // Try the next candidate.
                }
            }
            if (acc.length === 0 && !sourceIsSitemap) {
                const htmlCandidates = [];
                try {
                    const html = await fetchPlainText(origin + '/');
                    sitemapsFromHtml(html, origin).forEach((href) => htmlCandidates.push(href));
                } catch (err) {
                    // HTML link discovery is best-effort.
                }
                for (const candidate of htmlCandidates) {
                    if (candidateSeen.has(candidate)) continue;
                    candidateSeen.add(candidate);
                    try {
                        await collectFromSitemap(candidate, 0, visited, acc);
                    } catch (err) {
                        // Try the next candidate.
                    }
                    if (acc.length > 0) break;
                }
            }
            if (acc.length === 0) {
                for (const candidate of fallback) {
                    try {
                        await collectFromSitemap(candidate, 0, visited, acc);
                    } catch (err) {
                        // Try the next candidate.
                    }
                    if (acc.length > 0) break;
                }
            }

            if (acc.length === 0) {
                setStatus('No sitemap found — set a CORS proxy or Crawl', 'invalid');
                return;
            }

            const count = applyImported(acc);
            setStatus(count + ' URLs from sitemap', 'valid');
        } finally {
            if (discoverBtn) discoverBtn.disabled = false;
        }
    }

    function handleFile(file) {
        if (!file || !FileReaderCtor) return;
        setStatus('Reading file…', '');
        const reader = new FileReaderCtor();
        reader.onload = async () => {
            try {
                const parsed = parseSitemap(String(reader.result || ''));
                if (parsed.kind === 'sitemapindex') {
                    const acc = [];
                    for (const child of parsed.locs) {
                        try {
                            await collectFromSitemap(child, 1, new Set(), acc);
                        } catch (err) {
                            // Ignore child sitemaps that cannot be fetched.
                        }
                    }
                    applyImported(acc);
                } else {
                    applyImported(parsed.locs);
                }
            } catch (err) {
                setStatus('Could not read sitemap', 'invalid');
            }
        };
        reader.onerror = () => setStatus('Could not read file', 'invalid');
        reader.readAsText(file);
    }

    function isAssetUrl(href) {
        let pathname = href;
        try { pathname = new UrlCtor(href).pathname; } catch (err) { /* keep href */ }
        return ASSET_RE.test(pathname);
    }

    function resolveLink(href, base, origin) {
        if (!href) return null;
        const raw = String(href).trim();
        if (!raw || raw.charAt(0) === '#') return null;
        if (/^(mailto|tel|javascript|data|ftp):/i.test(raw)) return null;

        let parsed;
        try {
            parsed = new UrlCtor(raw, base);
        } catch (err) {
            return null;
        }

        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (parsed.origin !== origin) return null;

        parsed.hash = '';
        if (isAssetUrl(parsed.href)) return null;
        return parsed.href;
    }

    async function crawlSite() {
        const source = sourceEl ? sourceEl.value.trim() : '';
        if (!source) {
            setStatus('Enter a site URL', 'invalid');
            return;
        }
        if (!fetchFn || !Parser) {
            setStatus('Crawl not supported here', 'invalid');
            return;
        }

        let start = normalizeUrl(source);
        if (!start) {
            setStatus('Enter a valid site URL', 'invalid');
            return;
        }

        let origin;
        try {
            const parsedStart = new UrlCtor(start);
            origin = parsedStart.origin;
            if (isSitemapPath(parsedStart.pathname)) start = origin + '/';
        } catch (err) {
            setStatus('Enter a valid site URL', 'invalid');
            return;
        }

        const maxPages = Math.max(1, Math.min(1000, parseInt(maxPagesEl && maxPagesEl.value, 10) || 50));
        const useProxy = !!proxyTemplate();

        crawlCancelled = false;
        crawlController = (typeof AbortController === 'function') ? new AbortController() : null;
        const signal = crawlController ? crawlController.signal : null;
        setStatus('Crawling…', '');
        if (crawlBtn) crawlBtn.disabled = true;
        if (cancelBtn) cancelBtn.classList.remove('hidden');

        try {
            const viaBackend = useProxy ? null : await crawlViaBackend(start, maxPages, signal);
            if (viaBackend && viaBackend.__error) {
                setStatus('Crawl service failed — retry or Import sitemap', 'invalid');
                return;
            }
            if (viaBackend) {
                if (!viaBackend.crawled && viaBackend.failed) {
                    setStatus('Crawl could not read the site — try Import sitemap', 'invalid');
                    return;
                }
                applyImported(viaBackend.urls);
                const note = viaBackend.timedOut ? ' (time limit)' : '';
                setStatus(viaBackend.urls.length + ' links · ' + (viaBackend.crawled || 0) + ' pages crawled' + note, 'valid');
                return;
            }

            const queue = [start];
            const visited = new Set([start]);
            const found = [start];
            let fetched = 0;
            let failed = 0;

            while (!crawlCancelled && queue.length > 0 && fetched < maxPages) {
                const batch = queue.splice(0, 4);
                await Promise.all(batch.map(async (pageUrl) => {
                    if (crawlCancelled || fetched >= maxPages) return;
                    fetched++;
                    setStatus('Crawling… ' + fetched + '/' + maxPages + ' · ' + found.length + ' links', '');

                    let html = null;
                    const pageTarget = useProxy ? buildProxyUrl(pageUrl) : pageUrl;
                    try {
                        const response = await timedFetch(pageTarget, { mode: 'cors' }, signal);
                        if (!response || !response.ok) {
                            failed++;
                            return;
                        }
                        const type = (response.headers && typeof response.headers.get === 'function')
                            ? (response.headers.get('content-type') || '')
                            : '';
                        if (!useProxy && type && !/html|xhtml/i.test(type)) return;
                        html = await response.text();
                    } catch (err) {
                        failed++;
                        return;
                    }

                    let doc;
                    try {
                        doc = new Parser().parseFromString(html, 'text/html');
                    } catch (err) {
                        return;
                    }

                    const anchors = Array.from(doc.querySelectorAll('a[href]'));
                    anchors.forEach((anchor) => {
                        const next = resolveLink(anchor.getAttribute('href'), pageUrl, origin);
                        if (!next || visited.has(next)) return;
                        visited.add(next);
                        found.push(next);
                        if (found.length < 10000) queue.push(next);
                    });
                }));
            }

            if (crawlCancelled) {
                applyImported(found);
                setStatus(found.length + ' links · ' + fetched + ' pages crawled (cancelled)', 'repaired');
                return;
            }

            if (fetched > 0 && failed >= fetched) {
                setStatus(useProxy
                    ? 'Crawl failed — check the CORS proxy or Import sitemap'
                    : 'Crawl blocked by CORS — set a CORS proxy, use Vercel, or Import sitemap', 'invalid');
                return;
            }

            applyImported(found);
            if (fetched > 0) {
                setStatus(found.length + ' links · ' + fetched + ' pages crawled', 'valid');
            }
        } finally {
            crawlController = null;
            if (crawlBtn) crawlBtn.disabled = false;
            if (cancelBtn) cancelBtn.classList.add('hidden');
        }
    }

    function extractPasted() {
        const xml = xmlEl ? xmlEl.value : '';
        if (!xml.trim()) {
            setStatus('Paste sitemap XML first', 'invalid');
            return;
        }
        const parsed = parseSitemap(xml);
        if (parsed.kind === 'sitemapindex') {
            setStatus('That is a sitemap index — paste a child sitemap', 'invalid');
            return;
        }
        if (parsed.locs.length === 0) {
            setStatus('No URLs found in XML', 'invalid');
            return;
        }
        applyImported(parsed.locs);
    }

    function copyOutput() {
        const text = output.textContent;
        if (!text || text === EMPTY) return;
        if (typeof UIUtils !== 'undefined' && UIUtils.copyToClipboard) {
            UIUtils.copyToClipboard(text, copyBtn);
        }
    }

    function downloadSitemap() {
        const text = output.textContent;
        if (!text || text === EMPTY) return;
        if (typeof Blob === 'undefined' || !UrlCtor || !UrlCtor.createObjectURL) return;

        const blob = new Blob([text], { type: 'application/xml;charset=utf-8' });
        const url = UrlCtor.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'sitemap.xml';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => {
            try { UrlCtor.revokeObjectURL(url); } catch (err) { /* ignore */ }
        }, 1000);
    }

    generateBtn.addEventListener('click', generate);
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
        crawlCancelled = true;
        if (crawlController) crawlController.abort();
        setStatus('Cancelling…', '');
    });
    if (builtinProxyBtn) builtinProxyBtn.addEventListener('click', async () => {
        const current = proxyEl ? proxyEl.value.trim() : '';
        if (current === BUILTIN_PROXY) {
            if (proxyEl) proxyEl.value = '';
            setStatus('Proxy cleared', 'valid');
            return;
        }
        builtinProxyBtn.disabled = true;
        setStatus('Checking for built-in API…', '');
        let sameOrigin = false;
        try {
            // Probe a URL guaranteed to be 200 upstream; a JSON error body still
            // proves the host runs our API (a host without it returns HTML 404).
            const probe = await timedFetch('/api/fetch?url=' + encodeURIComponent('https://example.com/'), { headers: { Accept: 'text/html' } });
            const probeCt = probe && probe.headers && typeof probe.headers.get === 'function'
                ? String(probe.headers.get('content-type') || '')
                : '';
            sameOrigin = !!(probe && (probe.ok || /json/.test(probeCt)));
        } catch (err) {
            sameOrigin = false;
        }
        builtinProxyBtn.disabled = false;
        if (sameOrigin) {
            if (proxyEl) proxyEl.value = '';
            setStatus('This host already has the built-in API — no proxy needed', 'valid');
            return;
        }
        if (proxyEl) proxyEl.value = BUILTIN_PROXY;
        setStatus('Built-in proxy set — cross-site fetches use this project\'s API', 'valid');
    });
    if (discoverBtn) discoverBtn.addEventListener('click', discoverSitemap);
    if (importBtn) importBtn.addEventListener('click', importSitemap);
    if (crawlBtn) crawlBtn.addEventListener('click', crawlSite);
    if (extractBtn) extractBtn.addEventListener('click', extractPasted);
    if (clearBtn) clearBtn.addEventListener('click', clearAll);
    if (copyBtn) copyBtn.addEventListener('click', copyOutput);
    if (downloadBtn) downloadBtn.addEventListener('click', downloadSitemap);

    if (fileEl) {
        fileEl.addEventListener('change', () => {
            const file = fileEl.files && fileEl.files[0];
            if (file) handleFile(file);
            fileEl.value = '';
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            generate();
        }
    });
    input.addEventListener('input', scheduleSave);
    if (sourceEl) sourceEl.addEventListener('change', scheduleSave);
    if (proxyEl) proxyEl.addEventListener('input', scheduleSave);

    restoreWorkspace();
});
