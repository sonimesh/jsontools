'use strict';

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
};

function requestUrl(req) {
    const host = (req.headers && req.headers.host) || 'localhost';
    return new URL(req.url || '/', 'https://' + host);
}

let rateLimitMax = parseInt(process.env.API_RATE_LIMIT, 10) || 120;
let rateWindowMs = parseInt(process.env.API_RATE_WINDOW_MS, 10) || 60000;
const rateBuckets = new Map();

function clientIp(req) {
    const fwd = req.headers && req.headers['x-forwarded-for'];
    if (fwd) return String(fwd).split(',')[0].trim();
    if (req.socket && req.socket.remoteAddress) return req.socket.remoteAddress;
    return 'unknown';
}

function rateCheck(req, res) {
    const now = Date.now();
    if (rateBuckets.size > 5000) {
        for (const [key, bucket] of rateBuckets) {
            if (bucket.resetAt <= now) rateBuckets.delete(key);
        }
    }
    const ip = clientIp(req);
    let bucket = rateBuckets.get(ip);
    if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + rateWindowMs };
        rateBuckets.set(ip, bucket);
    }
    bucket.count++;
    if (bucket.count > rateLimitMax) {
        const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
        const body = JSON.stringify({ error: 'Too many requests' });
        res.writeHead(429, Object.assign({
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(body),
            'Retry-After': String(retryAfter)
        }, CORS_HEADERS));
        res.end(body);
        return false;
    }
    return true;
}

function _setRateLimit(max, windowMs) {
    rateLimitMax = max || 120;
    rateWindowMs = windowMs || 60000;
    rateBuckets.clear();
}

function _resetRateLimit() {
    rateBuckets.clear();
}

function withApi(handler) {
    return function (req, res) {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, CORS_HEADERS);
            res.end();
            return;
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            const body = JSON.stringify({ error: 'Method not allowed' });
            res.writeHead(405, Object.assign({
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Length': Buffer.byteLength(body)
            }, CORS_HEADERS));
            res.end(body);
            return;
        }
        if (!rateCheck(req, res)) return;
        try {
            const result = handler(res, requestUrl(req));
            if (result && typeof result.catch === 'function') {
                result.catch((err) => {
                    if (res.headersSent) return;
                    const body = JSON.stringify({ error: err.message || 'Request failed' });
                    res.writeHead(500, Object.assign({
                        'Content-Type': 'application/json; charset=utf-8',
                        'Content-Length': Buffer.byteLength(body)
                    }, CORS_HEADERS));
                    res.end(body);
                });
            }
        } catch (err) {
            const body = JSON.stringify({ error: err.message || 'Request failed' });
            res.writeHead(500, Object.assign({
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Length': Buffer.byteLength(body)
            }, CORS_HEADERS));
            res.end(body);
        }
    };
}

module.exports = { withApi, CORS_HEADERS, rateCheck, _setRateLimit, _resetRateLimit };
