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
    const fileEl = document.getElementById('sitemap-file');
    const pasteEl = document.getElementById('sitemap-paste');
    const xmlEl = document.getElementById('sitemap-xml');
    const generateBtn = document.getElementById('btn-sitemap-generate');
    const importBtn = document.getElementById('btn-sitemap-import');
    const crawlBtn = document.getElementById('btn-sitemap-crawl');
    const extractBtn = document.getElementById('btn-sitemap-extract');
    const clearBtn = document.getElementById('btn-sitemap-clear');
    const copyBtn = document.getElementById('btn-sitemap-copy');
    const downloadBtn = document.getElementById('btn-sitemap-download');

    if (!input || !output || !statusEl || !generateBtn) return;

    const FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];
    const EMPTY = '—';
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

    async function fetchSitemapText(target) {
        try {
            const endpoint = '/api/fetch?url=' + encodeURIComponent(target);
            const response = await fetchFn(endpoint, { headers: { Accept: 'application/xml,text/xml,text/plain' } });
            if (response && response.ok) {
                const text = await response.text();
                if (/<urlset[\s>]|<sitemapindex[\s>]/i.test(text)) return text;
                const err = new Error('Not a sitemap');
                err.code = 'NOT_SITEMAP';
                throw err;
            }
        } catch (err) {
            // Backend unavailable; fall back to a direct browser fetch.
        }

        const response = await fetchFn(target, { mode: 'cors' });
        if (!response || !response.ok) {
            throw new Error('HTTP ' + (response ? response.status : 'error'));
        }
        const text = await response.text();
        if (!/<urlset[\s>]|<sitemapindex[\s>]/i.test(text)) {
            const err = new Error('Not a sitemap');
            err.code = 'NOT_SITEMAP';
            throw err;
        }
        return text;
    }

    async function crawlViaBackend(start, maxPages) {
        try {
            const endpoint = '/api/crawl?url=' + encodeURIComponent(start) + '&max=' + maxPages;
            const response = await fetchFn(endpoint, { headers: { Accept: 'application/json' } });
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
            for (const child of parsed.locs) {
                try {
                    await collectFromSitemap(child, depth + 1, visited, acc);
                } catch (err) {
                    // Skip unreachable child sitemaps (often CORS-blocked) and keep going.
                }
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
            return;
        }

        input.value = unique.join('\n');
        generate();
        setStatus(unique.length + ' URLs imported', 'valid');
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
            if (/sitemap[^/]*\.xml$/i.test(parsedStart.pathname) || /\/sitemaps?\//i.test(parsedStart.pathname)) start = origin + '/';
        } catch (err) {
            setStatus('Enter a valid site URL', 'invalid');
            return;
        }

        const maxPages = Math.max(1, Math.min(500, parseInt(maxPagesEl && maxPagesEl.value, 10) || 50));

        setStatus('Crawling…', '');
        if (crawlBtn) crawlBtn.disabled = true;

        try {
            const viaBackend = await crawlViaBackend(start, maxPages);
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

            while (queue.length > 0 && fetched < maxPages) {
                const batch = queue.splice(0, 4);
                await Promise.all(batch.map(async (pageUrl) => {
                    if (fetched >= maxPages) return;
                    fetched++;
                    setStatus('Crawling… ' + fetched + '/' + maxPages, '');

                    let html = null;
                    try {
                        const response = await fetchFn(pageUrl, { mode: 'cors' });
                        if (!response || !response.ok) {
                            failed++;
                            return;
                        }
                        const type = (response.headers && typeof response.headers.get === 'function')
                            ? (response.headers.get('content-type') || '')
                            : '';
                        if (type && !/html|xhtml/i.test(type)) return;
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
                        if (found.length < 5000) queue.push(next);
                    });
                }));
            }

            if (fetched > 0 && failed >= fetched) {
                setStatus('Crawl needs the server API — use Vercel or Import sitemap', 'invalid');
                return;
            }

            applyImported(found);
            if (fetched > 0) {
                setStatus(found.length + ' links · ' + fetched + ' pages crawled', 'valid');
            }
        } finally {
            if (crawlBtn) crawlBtn.disabled = false;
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
});
