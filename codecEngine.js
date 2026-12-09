(function (global) {
    const enc = new TextEncoder();
    const dec = new TextDecoder();

    function bytesOf(str) { return enc.encode(String(str)); }
    function strOf(bytes) { return dec.decode(bytes); }

    function encodeBase64(str) {
        let bin = '';
        const bytes = bytesOf(str);
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }
    function decodeBase64(input) {
        const s = String(input).replace(/\s+/g, '');
        if (!s) return '';
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) throw new Error('Invalid base64 input');
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return strOf(bytes);
    }

    const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    function encodeBase32(str) {
        const bytes = bytesOf(str);
        let bits = 0, value = 0, out = '';
        for (let i = 0; i < bytes.length; i++) {
            value = (value << 8) | bytes[i];
            bits += 8;
            while (bits >= 5) {
                out += B32[(value >>> (bits - 5)) & 31];
                bits -= 5;
            }
        }
        if (bits > 0) out += B32[(value << (5 - bits)) & 31];
        while (out.length % 8 !== 0) out += '=';
        return out;
    }
    function decodeBase32(input) {
        const s = String(input).replace(/[\s=]+/g, '').toUpperCase();
        if (!s) return '';
        if (/[^A-Z2-7]/.test(s)) throw new Error('Invalid base32 input');
        let bits = 0, value = 0;
        const bytes = [];
        for (let i = 0; i < s.length; i++) {
            value = (value << 5) | B32.indexOf(s[i]);
            bits += 5;
            if (bits >= 8) {
                bytes.push((value >>> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return strOf(Uint8Array.from(bytes));
    }

    const HTML_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function encodeHtml(str) { return String(str).replace(/[&<>"']/g, (c) => HTML_MAP[c]); }
    function decodeHtml(str) {
        const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '\u00a9', reg: '\u00ae', hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', laquo: '\u00ab', raquo: '\u00bb', times: '\u00d7', divide: '\u00f7' };
        return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, body) => {
            if (body[0] === '#') {
                const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
                return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
            }
            return Object.prototype.hasOwnProperty.call(named, body) ? named[body] : m;
        });
    }

    function encodeUnicode(str) {
        let out = '';
        for (const ch of String(str)) {
            const cp = ch.codePointAt(0);
            if (cp > 0xffff) {
                const h = Math.floor((cp - 0x10000) / 0x400) + 0xd800;
                const l = ((cp - 0x10000) % 0x400) + 0xdc00;
                out += '\\u' + h.toString(16).padStart(4, '0') + '\\u' + l.toString(16).padStart(4, '0');
            } else {
                out += '\\u' + cp.toString(16).padStart(4, '0');
            }
        }
        return out;
    }
    function decodeUnicode(str) {
        return String(str).replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, braces, quad) => {
            const cp = parseInt(braces || quad, 16);
            return Number.isFinite(cp) ? String.fromCodePoint(cp) : m;
        });
    }

    function encodeAscii(str) { return Array.from(String(str)).map((c) => c.codePointAt(0)).join(' '); }
    function decodeAscii(str) {
        const parts = String(str).trim().split(/[\s,]+/).filter(Boolean);
        return parts.map((p) => {
            const n = Number(p);
            if (!Number.isInteger(n) || n < 0 || n > 0x10ffff) throw new Error('Invalid code point: ' + p);
            return String.fromCodePoint(n);
        }).join('');
    }

    function encodeHex(str) {
        const bytes = bytesOf(str);
        let out = '';
        for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
        return out;
    }
    function decodeHex(input) {
        const s = String(input).replace(/\s+/g, '').replace(/^0x/i, '');
        if (s.length % 2 !== 0 || /[^0-9a-fA-F]/.test(s)) throw new Error('Invalid hex input');
        const bytes = new Uint8Array(s.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.substr(i * 2, 2), 16);
        return strOf(bytes);
    }

    function encodeBinary(str) {
        const bytes = bytesOf(str);
        const out = [];
        for (let i = 0; i < bytes.length; i++) out.push(bytes[i].toString(2).padStart(8, '0'));
        return out.join(' ');
    }
    function decodeBinary(input) {
        const parts = String(input).trim().split(/[\s,]+/).filter(Boolean);
        if (!parts.length) return '';
        if (parts.some((p) => !/^[01]{1,8}$/.test(p))) throw new Error('Invalid binary input');
        return strOf(Uint8Array.from(parts.map((p) => parseInt(p, 2))));
    }

    function encodeDecimalBytes(str) { return Array.from(bytesOf(str)).join(' '); }
    function decodeDecimalBytes(input) {
        const parts = String(input).trim().split(/[\s,]+/).filter(Boolean);
        const bytes = parts.map((p) => {
            const n = Number(p);
            if (!Number.isInteger(n) || n < 0 || n > 255) throw new Error('Invalid byte: ' + p);
            return n;
        });
        return strOf(Uint8Array.from(bytes));
    }

    function encodeUtf16(str) {
        const out = [];
        for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i).toString(16).padStart(4, '0'));
        return out.join(' ');
    }
    function decodeUtf16(input) {
        const s = String(input).replace(/[\s,]+/g, '');
        if (s.length % 4 !== 0 || /[^0-9a-fA-F]/.test(s)) throw new Error('Invalid UTF-16 hex input');
        let out = '';
        for (let i = 0; i < s.length; i += 4) out += String.fromCharCode(parseInt(s.substr(i, 4), 16));
        return out;
    }

    function inspectUtf8(str) {
        return Array.from(String(str)).map((ch) => {
            const bytes = enc.encode(ch);
            return {
                ch,
                cp: 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'),
                hex: Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(' '),
                dec: Array.from(bytes).join(' '),
                count: bytes.length
            };
        });
    }

    function decToHex(input) {
        const parts = String(input).trim().split(/[\s,]+/).filter(Boolean);
        return parts.map((p) => {
            const n = BigInt(p);
            return n.toString(16).toUpperCase();
        }).join(' ');
    }
    function hexToDec(input) {
        const parts = String(input).trim().split(/[\s,]+/).filter(Boolean);
        return parts.map((p) => {
            const clean = p.replace(/^0x/i, '');
            if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error('Invalid hex number: ' + p);
            return BigInt('0x' + clean).toString(10);
        }).join(' ');
    }

    const api = {
        encodeBase64, decodeBase64, encodeBase32, decodeBase32,
        encodeUrl: (s) => encodeURIComponent(String(s)), decodeUrl: (s) => decodeURIComponent(String(s)),
        encodeHtml, decodeHtml, encodeUnicode, decodeUnicode, encodeAscii, decodeAscii,
        encodeHex, decodeHex, encodeBinary, decodeBinary, encodeDecimalBytes, decodeDecimalBytes,
        encodeUtf16, decodeUtf16, inspectUtf8, decToHex, hexToDec
    };

    global.CodecEngine = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
