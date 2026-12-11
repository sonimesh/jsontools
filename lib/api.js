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

module.exports = { withApi, CORS_HEADERS };
