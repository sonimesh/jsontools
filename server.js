'use strict';

/*
 * DevTools Pro server
 * - Serves the static site from this directory.
 * - GET /api/crawl?url=<site>&max=<n>  -> crawls same-origin links server-side (no CORS)
 * - GET /api/fetch?url=<url>           -> fetches a sitemap.xml server-side (no CORS)
 * - GET /api/tls-cert?host=&port=      -> inspects a live TLS certificate chain
 * - GET /api/redirect-chain?url=       -> follows an HTTP redirect chain server-side
 *
 * Zero dependencies. Requires Node 18+ (global fetch).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const tls = require('tls');
const { rateCheck } = require('./lib/api');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE === '1';
const MAX_PAGES_LIMIT = 1000;
const MAX_LINKS = 10000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12000;
const CRAWL_BUDGET_MS = Math.max(1000, Number(process.env.CRAWL_BUDGET_MS) || 45000);
const MAX_REDIRECTS = 5;
const CONCURRENCY = 4;

const ASSET_RE = /\.(?:jpe?g|png|gif|svg|webp|avif|bmp|ico|css|js|mjs|json|xml|rss|atom|pdf|zip|gz|tgz|rar|7z|mp4|webm|mov|avi|mp3|wav|ogg|woff2?|ttf|otf|eot)$/i;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8'
};

const BLOCKED_FILES = new Set([
    '/server.js',
    '/package.json',
    '/package-lock.json',
    '/Dockerfile',
    '/.dockerignore',
    '/.gitignore'
]);

function isPrivateAddress(address) {
    if (!address) return true;

    const v4 = address.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (v4) {
        const a = Number(v4[1]);
        const b = Number(v4[2]);
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
        if (a >= 224) return true;
        return false;
    }

    const lower = address.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (lower.startsWith('::ffff:')) return isPrivateAddress(lower.slice(7));
    return false;
}

async function assertPublicUrl(target) {
    let parsed;
    try {
        parsed = new URL(target);
    } catch (err) {
        throw new Error('Invalid URL');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Only http(s) URLs are allowed');
    }
    if (!parsed.hostname) throw new Error('Missing hostname');

    if (ALLOW_PRIVATE) return parsed;

    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.localhost')) {
        throw new Error('Private host blocked');
    }

    let records;
    try {
        records = await dns.lookup(host, { all: true, verbatim: true });
    } catch (err) {
        throw new Error('Host not found');
    }
    if (!records.length) throw new Error('Host not found');
    for (const record of records) {
        if (isPrivateAddress(record.address)) throw new Error('Private address blocked');
    }
    return parsed;
}

async function fetchText(target, options = {}) {
    let current = await assertPublicUrl(target);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        let response;
        try {
            response = await fetch(current.href, {
                redirect: 'manual',
                signal: controller.signal,
                headers: {
                    'User-Agent': 'DevToolsProSitemapBot/1.0 (+https://github.com/sonimesh/jsontools)',
                    'Accept': options.accept || '*/*'
                }
            });
        } finally {
            clearTimeout(timer);
        }

        if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get('location');
            if (!location) throw new Error('Redirect without Location');
            current = await assertPublicUrl(new URL(location, current.href).href);
            continue;
        }

        if (!response.ok) {
            const err = new Error('HTTP ' + response.status);
            err.status = response.status;
            throw err;
        }

        const declared = Number(response.headers.get('content-length') || 0);
        if (declared > MAX_BODY_BYTES) throw new Error('Response too large');

        const text = await response.text();
        if (text.length > MAX_BODY_BYTES) throw new Error('Response too large');

        return {
            text,
            contentType: response.headers.get('content-type') || '',
            finalUrl: current.href
        };
    }

    throw new Error('Too many redirects');
}

function decodeEntities(value) {
    return value
        .replace(/&amp;/gi, '&')
        .replace(/&#0*38;/g, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#0*39;/g, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>');
}

function isAssetPath(pathname) {
    return ASSET_RE.test(pathname);
}

function extractLinks(html, baseUrl, origin) {
    const cleaned = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<script\b[\s\S]*?<\/script>/gi, '')
        .replace(/<style\b[\s\S]*?<\/style>/gi, '');

    const links = [];
    const re = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
    let match;
    while ((match = re.exec(cleaned)) !== null) {
        const raw = decodeEntities((match[1] || match[2] || match[3] || '').trim());
        if (!raw || raw.charAt(0) === '#') continue;
        if (/^(mailto|tel|javascript|data|ftp):/i.test(raw)) continue;

        let resolved;
        try {
            resolved = new URL(raw, baseUrl);
        } catch (err) {
            continue;
        }

        if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
        if (resolved.origin !== origin) continue;
        resolved.hash = '';
        if (isAssetPath(resolved.pathname)) continue;
        links.push(resolved.href);
    }
    return links;
}

async function crawlSite(startUrl, maxPages) {
    const start = await assertPublicUrl(startUrl);
    start.hash = '';
    const origin = start.origin;

    const queue = [start.href];
    const visited = new Set(queue);
    const urls = [start.href];
    let crawled = 0;
    let failed = 0;
    let timedOut = false;
    const deadline = Date.now() + CRAWL_BUDGET_MS;

    while (queue.length > 0 && crawled < maxPages) {
        if (Date.now() > deadline) {
            timedOut = true;
            break;
        }
        const batch = queue.splice(0, CONCURRENCY);
        const results = await Promise.all(batch.map(async (pageUrl) => {
            try {
                const res = await fetchText(pageUrl, { accept: 'text/html,application/xhtml+xml' });
                if (res.contentType && !/html|xhtml/i.test(res.contentType)) {
                    return { ok: false, links: [] };
                }
                return { ok: true, links: extractLinks(res.text, res.finalUrl, origin) };
            } catch (err) {
                return { ok: false, links: [] };
            }
        }));

        for (const result of results) {
            if (crawled >= maxPages) break;
            crawled++;
            if (!result.ok) {
                failed++;
                continue;
            }
            for (const link of result.links) {
                if (visited.has(link)) continue;
                visited.add(link);
                if (urls.length < MAX_LINKS) {
                    urls.push(link);
                    queue.push(link);
                }
            }
        }
    }

    return { start: start.href, urls, crawled, failed, timedOut };
}

function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(body);
}

function pemFromDer(der) {
    const b64 = der.toString('base64').match(/.{1,64}/g).join('\n');
    return '-----BEGIN CERTIFICATE-----\n' + b64 + '\n-----END CERTIFICATE-----\n';
}

async function handleRedirectChain(res, url) {
    const target = (url.searchParams.get('url') || '').trim();
    if (!target) { sendJson(res, 400, { error: 'Missing url' }); return; }

    const chain = [];
    const seen = new Set();
    let current = target;

    try {
        for (let i = 0; i < 12; i++) {
            const safe = await assertPublicUrl(current);
            const normalized = safe.href;
            if (seen.has(normalized)) {
                chain.push({ url: current, status: 0, statusText: 'Redirect loop', location: null, elapsedMs: 0 });
                break;
            }
            seen.add(normalized);

            const started = Date.now();
            const response = await fetch(normalized, {
                method: 'GET',
                redirect: 'manual',
                headers: { 'User-Agent': 'DevToolsPro-RedirectCheck/1.0' },
                signal: AbortSignal.timeout(10000)
            });
            const elapsedMs = Date.now() - started;
            const rawLocation = response.headers.get('location');
            let location = null;
            if (rawLocation) {
                try { location = new URL(rawLocation, response.url || normalized).href; }
                catch (err) { location = rawLocation; }
            }
            chain.push({
                url: normalized,
                status: response.status,
                statusText: response.statusText || '',
                location: location,
                elapsedMs: elapsedMs
            });
            if (response.body && response.body.cancel) {
                try { await response.body.cancel(); } catch (err) { /* ignore */ }
            }
            if (!location || response.status < 300 || response.status >= 400) break;
            current = location;
        }
        const last = chain[chain.length - 1];
        const finalUrl = (last && (last.location || last.url)) || target;
        const redirects = chain.filter((step) => step.status >= 300 && step.status < 400 && step.location).length;
        sendJson(res, 200, { chain: chain, finalUrl: finalUrl, redirects: redirects });
    } catch (err) {
        sendJson(res, chain.length ? 502 : 400, {
            error: err.message || 'Redirect check failed',
            chain: chain
        });
    }
}

function handleTlsCert(res, url) {
    const host = (url.searchParams.get('host') || '').trim();
    const rawPort = url.searchParams.get('port');
    const port = rawPort === null ? 443 : Number(rawPort);

    if (!host) { sendJson(res, 400, { error: 'Missing host' }); return; }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        sendJson(res, 400, { error: 'Invalid port' });
        return;
    }
    if (/[^a-zA-Z0-9.\-:]/.test(host)) {
        sendJson(res, 400, { error: 'Invalid host' });
        return;
    }

    assertPublicUrl('https://' + host + ':' + port).then((target) => {
        const targetHost = target.hostname;
        const targetPort = Number(target.port) || 443;
        let settled = false;
        let socket;

        function finish(status, payload) {
            if (settled) return;
            settled = true;
            if (socket) socket.destroy();
            sendJson(res, status, payload);
        }

        try {
            const isIpLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(targetHost) || targetHost.includes(':');
            socket = tls.connect({
                host: targetHost,
                port: targetPort,
                servername: isIpLiteral ? undefined : targetHost,
                rejectUnauthorized: false,
                timeout: 8000
            }, () => {
                try {
                    const leaf = socket.getPeerCertificate(true);
                    if (!leaf || !leaf.raw) throw new Error('No peer certificate');
                    const certificates = [];
                    const seen = new Set();
                    let current = leaf;
                    while (current && current.raw) {
                        const key = current.fingerprint256 || current.fingerprint;
                        if (seen.has(key)) break;
                        seen.add(key);
                        certificates.push(pemFromDer(current.raw));
                        current = current.issuerCertificate;
                        if (!current || current === leaf) break;
                    }
                    finish(200, {
                        host: targetHost,
                        port: targetPort,
                        protocol: socket.getProtocol(),
                        cipher: socket.getCipher(),
                        alpnProtocol: socket.alpnProtocol || null,
                        authorized: socket.authorized,
                        authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
                        servername: socket.servername || targetHost,
                        certificates: certificates
                    });
                } catch (err) {
                    finish(400, { error: err.message || 'TLS inspection failed' });
                }
            });
            socket.on('timeout', () => finish(400, { error: 'TLS handshake timed out' }));
            socket.on('error', (err) => finish(400, { error: err.message || 'TLS connection failed' }));
        } catch (err) {
            finish(400, { error: err.message || 'TLS connection failed' });
        }
    }).catch((err) => {
        sendJson(res, 400, { error: err.message || 'Host not allowed' });
    });
}

async function handleCrawl(res, url) {
    const target = url.searchParams.get('url');
    if (!target) {
        sendJson(res, 400, { error: 'Missing url' });
        return;
    }

    const requested = parseInt(url.searchParams.get('max'), 10);
    const maxPages = Math.max(1, Math.min(MAX_PAGES_LIMIT, Number.isFinite(requested) ? requested : 50));

    try {
        const result = await crawlSite(target, maxPages);
        sendJson(res, 200, result);
    } catch (err) {
        sendJson(res, 400, { error: err.message || 'Crawl failed' });
    }
}

async function handleFetch(res, url) {
    const target = url.searchParams.get('url');
    if (!target) {
        sendJson(res, 400, { error: 'Missing url' });
        return;
    }

    try {
        const result = await fetchText(target, { accept: 'application/xml,text/xml,text/plain,*/*' });
        const type = result.contentType || 'application/xml; charset=utf-8';
        res.writeHead(200, {
            'Content-Type': type,
            'Content-Length': Buffer.byteLength(result.text),
            'Cache-Control': 'no-store'
        });
        res.end(result.text);
    } catch (err) {
        sendJson(res, 400, { error: err.message || 'Fetch failed' });
    }
}

function serveStatic(req, res, pathname) {
    let rel;
    try {
        rel = decodeURIComponent(pathname);
    } catch (err) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad request');
        return;
    }

    if (rel === '/' || rel === '') rel = '/index.html';
    if (BLOCKED_FILES.has(rel) || rel.startsWith('/.')) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
    }

    const filePath = path.resolve(ROOT, '.' + rel);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache'
        });

        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        fs.createReadStream(filePath).pipe(res);
    });
}

const server = http.createServer((req, res) => {
    let url;
    try {
        url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
    } catch (err) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad request');
        return;
    }

    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        });
        res.end();
        return;
    }

    if (url.pathname === '/api/crawl' || url.pathname === '/api/fetch' || url.pathname === '/api/tls-cert' || url.pathname === '/api/redirect-chain') {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            sendJson(res, 405, { error: 'Method not allowed' });
            return;
        }
        if (!rateCheck(req, res)) return;
        if (url.pathname === '/api/crawl') handleCrawl(res, url);
        else if (url.pathname === '/api/fetch') handleFetch(res, url);
        else if (url.pathname === '/api/tls-cert') handleTlsCert(res, url);
        else handleRedirectChain(res, url);
        return;
    }

    if (url.pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Not found' });
        return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
        return;
    }

    serveStatic(req, res, url.pathname);
});

if (require.main === module) {
    if (typeof fetch !== 'function') {
        console.error('Node 18 or newer is required (global fetch is missing).');
        process.exit(1);
    }
    server.listen(PORT, () => {
        console.log('DevTools Pro running at http://localhost:' + PORT);
    });
}

module.exports = {
    server,
    crawlSite,
    fetchText,
    extractLinks,
    isPrivateAddress,
    assertPublicUrl,
    sendJson,
    pemFromDer,
    handleCrawl,
    handleFetch,
    handleTlsCert,
    handleRedirectChain
};
