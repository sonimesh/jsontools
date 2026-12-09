(function (global) {
    function toBytes(input) {
        if (input instanceof Uint8Array) return input;
        if (typeof input === 'string') return new TextEncoder().encode(input);
        if (Array.isArray(input)) return Uint8Array.from(input);
        return new TextEncoder().encode(String(input));
    }

    function bytesToHex(bytes) {
        let out = '';
        for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
        return out;
    }

    function concat(a, b) {
        const out = new Uint8Array(a.length + b.length);
        out.set(a, 0);
        out.set(b, a.length);
        return out;
    }

    function pad(msg, blockSize, lenBytes, littleEndian) {
        const ml = msg.length * 8;
        const withOne = msg.length + 1;
        const padLen = (blockSize - lenBytes - (withOne % blockSize) + blockSize) % blockSize;
        const buf = new Uint8Array(withOne + padLen + lenBytes);
        buf.set(msg, 0);
        buf[msg.length] = 0x80;
        const dv = new DataView(buf.buffer);
        if (lenBytes === 8) {
            if (littleEndian) {
                dv.setUint32(buf.length - 8, ml >>> 0, true);
                dv.setUint32(buf.length - 4, Math.floor(ml / 4294967296) >>> 0, true);
            } else {
                dv.setUint32(buf.length - 8, Math.floor(ml / 4294967296) >>> 0, false);
                dv.setUint32(buf.length - 4, ml >>> 0, false);
            }
        } else {
            const bits = BigInt(msg.length) * 8n;
            let hi = bits >> 64n;
            const lo = bits & 0xffffffffffffffffn;
            for (let i = 0; i < 8; i++) {
                buf[buf.length - 16 + i] = Number((hi >> BigInt(8 * (7 - i))) & 0xffn);
                buf[buf.length - 8 + i] = Number((lo >> BigInt(8 * (7 - i))) & 0xffn);
            }
        }
        return buf;
    }

    function rotl32(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }

    function md5(input) {
        const bytes = toBytes(input);
        const s = [7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
        const K = new Uint32Array(64);
        for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
        const buf = pad(bytes, 64, 8, true);
        const dv = new DataView(buf.buffer);
        let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        const M = new Uint32Array(16);
        for (let off = 0; off < buf.length; off += 64) {
            for (let j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
            let A = a0, B = b0, C = c0, D = d0;
            for (let i = 0; i < 64; i++) {
                let F, g;
                if (i < 16) { F = (B & C) | (~B & D); g = i; }
                else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
                else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
                else { F = C ^ (B | ~D); g = (7 * i) % 16; }
                F = (F + A + K[i] + M[g]) >>> 0;
                A = D; D = C; C = B;
                B = (B + rotl32(F, s[(i >> 4) * 4 + (i % 4)])) >>> 0;
            }
            a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
        }
        const out = new Uint8Array(16);
        const ov = new DataView(out.buffer);
        ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
        return out;
    }

    function sha1(input) {
        const bytes = toBytes(input);
        const buf = pad(bytes, 64, 8, false);
        const dv = new DataView(buf.buffer);
        let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
        const w = new Uint32Array(80);
        for (let off = 0; off < buf.length; off += 64) {
            for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
            for (let i = 16; i < 80; i++) w[i] = rotl32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
            let a = h0, b = h1, c = h2, d = h3, e = h4;
            for (let i = 0; i < 80; i++) {
                let f, k;
                if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
                else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
                else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
                else { f = b ^ c ^ d; k = 0xca62c1d6; }
                const t = (rotl32(a, 5) + f + e + k + w[i]) >>> 0;
                e = d; d = c; c = rotl32(b, 30); b = a; a = t;
            }
            h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
        }
        const out = new Uint8Array(20);
        const ov = new DataView(out.buffer);
        ov.setUint32(0, h0, false); ov.setUint32(4, h1, false); ov.setUint32(8, h2, false); ov.setUint32(12, h3, false); ov.setUint32(16, h4, false);
        return out;
    }

    const K256 = new Uint32Array([
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ]);

    function rotr32(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

    function sha256(input) {
        const bytes = toBytes(input);
        const buf = pad(bytes, 64, 8, false);
        const dv = new DataView(buf.buffer);
        const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
        const w = new Uint32Array(64);
        for (let off = 0; off < buf.length; off += 64) {
            for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
            for (let i = 16; i < 64; i++) {
                const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }
            let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
            for (let i = 0; i < 64; i++) {
                const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
                const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
            }
            H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
            H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
        }
        const out = new Uint8Array(32);
        const ov = new DataView(out.buffer);
        for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i], false);
        return out;
    }

    const MASK64 = 0xffffffffffffffffn;
    const K512 = [
        0x428a2f98d728ae22n,0x7137449123ef65cdn,0xb5c0fbcfec4d3b2fn,0xe9b5dba58189dbbcn,
        0x3956c25bf348b538n,0x59f111f1b605d019n,0x923f82a4af194f9bn,0xab1c5ed5da6d8118n,
        0xd807aa98a3030242n,0x12835b0145706fben,0x243185be4ee4b28cn,0x550c7dc3d5ffb4e2n,
        0x72be5d74f27b896fn,0x80deb1fe3b1696b1n,0x9bdc06a725c71235n,0xc19bf174cf692694n,
        0xe49b69c19ef14ad2n,0xefbe4786384f25e3n,0x0fc19dc68b8cd5b5n,0x240ca1cc77ac9c65n,
        0x2de92c6f592b0275n,0x4a7484aa6ea6e483n,0x5cb0a9dcbd41fbd4n,0x76f988da831153b5n,
        0x983e5152ee66dfabn,0xa831c66d2db43210n,0xb00327c898fb213fn,0xbf597fc7beef0ee4n,
        0xc6e00bf33da88fc2n,0xd5a79147930aa725n,0x06ca6351e003826fn,0x142929670a0e6e70n,
        0x27b70a8546d22ffcn,0x2e1b21385c26c926n,0x4d2c6dfc5ac42aedn,0x53380d139d95b3dfn,
        0x650a73548baf63den,0x766a0abb3c77b2a8n,0x81c2c92e47edaee6n,0x92722c851482353bn,
        0xa2bfe8a14cf10364n,0xa81a664bbc423001n,0xc24b8b70d0f89791n,0xc76c51a30654be30n,
        0xd192e819d6ef5218n,0xd69906245565a910n,0xf40e35855771202an,0x106aa07032bbd1b8n,
        0x19a4c116b8d2d0c8n,0x1e376c085141ab53n,0x2748774cdf8eeb99n,0x34b0bcb5e19b48a8n,
        0x391c0cb3c5c95a63n,0x4ed8aa4ae3418acbn,0x5b9cca4f7763e373n,0x682e6ff3d6b2b8a3n,
        0x748f82ee5defb2fcn,0x78a5636f43172f60n,0x84c87814a1f0ab72n,0x8cc702081a6439ecn,
        0x90befffa23631e28n,0xa4506cebde82bde9n,0xbef9a3f7b2c67915n,0xc67178f2e372532bn,
        0xca273eceea26619cn,0xd186b8c721c0c207n,0xeada7dd6cde0eb1en,0xf57d4f7fee6ed178n,
        0x06f067aa72176fban,0x0a637dc5a2c898a6n,0x113f9804bef90daen,0x1b710b35131c471bn,
        0x28db77f523047d84n,0x32caab7b40c72493n,0x3c9ebe0a15c9bebcn,0x431d67c49c100d4cn,
        0x4cc5d4becb3e42b6n,0x597f299cfc657e2an,0x5fcb6fab3ad6faecn,0x6c44198c4a475817n
    ];

    function rotr64(x, n) {
        const b = BigInt(n);
        return ((x >> b) | (x << (64n - b))) & MASK64;
    }

    function sha512(input, is384) {
        const bytes = toBytes(input);
        const buf = pad(bytes, 128, 16, false);
        const dv = new DataView(buf.buffer);
        const H = is384
            ? [0xcbbb9d5dc1059ed8n,0x629a292a367cd507n,0x9159015a3070dd17n,0x152fecd8f70e5939n,0x67332667ffc00b31n,0x8eb44a8768581511n,0xdb0c2e0d64f98fa7n,0x47b5481dbefa4fa4n]
            : [0x6a09e667f3bcc908n,0xbb67ae8584caa73bn,0x3c6ef372fe94f82bn,0xa54ff53a5f1d36f1n,0x510e527fade682d1n,0x9b05688c2b3e6c1fn,0x1f83d9abfb41bd6bn,0x5be0cd19137e2179n];
        const w = new Array(80);
        for (let off = 0; off < buf.length; off += 128) {
            for (let i = 0; i < 16; i++) {
                let v = 0n;
                for (let j = 0; j < 8; j++) v = (v << 8n) | BigInt(buf[off + i * 8 + j]);
                w[i] = v;
            }
            for (let i = 16; i < 80; i++) {
                const s0 = rotr64(w[i - 15], 1) ^ rotr64(w[i - 15], 8) ^ (w[i - 15] >> 7n);
                const s1 = rotr64(w[i - 2], 19) ^ rotr64(w[i - 2], 61) ^ (w[i - 2] >> 6n);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & MASK64;
            }
            let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
            for (let i = 0; i < 80; i++) {
                const S1 = rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + S1 + ch + K512[i] + w[i]) & MASK64;
                const S0 = rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) & MASK64;
                h = g; g = f; f = e; e = (d + t1) & MASK64; d = c; c = b; b = a; a = (t1 + t2) & MASK64;
            }
            H[0] = (H[0] + a) & MASK64; H[1] = (H[1] + b) & MASK64; H[2] = (H[2] + c) & MASK64; H[3] = (H[3] + d) & MASK64;
            H[4] = (H[4] + e) & MASK64; H[5] = (H[5] + f) & MASK64; H[6] = (H[6] + g) & MASK64; H[7] = (H[7] + h) & MASK64;
        }
        const words = is384 ? 6 : 8;
        const out = new Uint8Array(words * 8);
        for (let i = 0; i < words; i++) {
            let v = H[i];
            for (let j = 7; j >= 0; j--) { out[i * 8 + j] = Number(v & 0xffn); v >>= 8n; }
        }
        return out;
    }

    const RC = [
        0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,
        0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,
        0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
        0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,
        0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,
        0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n
    ];
    const RHO = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];

    function keccakF(A) {
        for (let round = 0; round < 24; round++) {
            const C = new Array(5);
            for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
            for (let x = 0; x < 5; x++) {
                const D = C[(x + 4) % 5] ^ rotr64(C[(x + 1) % 5], 63);
                for (let y = 0; y < 5; y++) A[x + 5 * y] = (A[x + 5 * y] ^ D) & MASK64;
            }
            const B = new Array(25);
            for (let x = 0; x < 5; x++) {
                for (let y = 0; y < 5; y++) {
                    const idx = x + 5 * y;
                    const nx = y;
                    const ny = (2 * x + 3 * y) % 5;
                    B[nx + 5 * ny] = RHO[idx] === 0 ? A[idx] : rotr64(A[idx], 64 - RHO[idx]);
                }
            }
            for (let x = 0; x < 5; x++) {
                for (let y = 0; y < 5; y++) {
                    const idx = x + 5 * y;
                    A[idx] = (B[idx] ^ ((~B[(x + 1) % 5 + 5 * y]) & B[(x + 2) % 5 + 5 * y])) & MASK64;
                }
            }
            A[0] = (A[0] ^ RC[round]) & MASK64;
        }
    }

    function sha3(input, rateBytes, outBytes) {
        const bytes = toBytes(input);
        const blockLen = rateBytes;
        const padLen = (blockLen - (bytes.length % blockLen)) % blockLen;
        const total = bytes.length + (padLen === 0 ? blockLen : padLen);
        const buf = new Uint8Array(total);
        buf.set(bytes, 0);
        buf[bytes.length] ^= 0x06;
        buf[total - 1] ^= 0x80;
        const A = new Array(25).fill(0n);
        const lanes = rateBytes / 8;
        for (let off = 0; off < total; off += blockLen) {
            for (let i = 0; i < lanes; i++) {
                let v = 0n;
                for (let j = 0; j < 8; j++) v |= BigInt(buf[off + i * 8 + j]) << BigInt(8 * j);
                A[i] ^= v;
            }
            keccakF(A);
        }
        const out = new Uint8Array(outBytes);
        let written = 0;
        while (written < outBytes) {
            for (let i = 0; i < lanes && written < outBytes; i++) {
                let v = A[i];
                for (let j = 0; j < 8 && written < outBytes; j++) {
                    out[written++] = Number(v & 0xffn);
                    v >>= 8n;
                }
            }
            if (written < outBytes) keccakF(A);
        }
        return out;
    }

    function crc32(input) {
        const bytes = toBytes(input);
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) {
            crc ^= bytes[i];
            for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
        }
        return ((crc ^ 0xffffffff) >>> 0);
    }

    const ALGS = {
        md5: { fn: md5, block: 64, out: 16 },
        sha1: { fn: sha1, block: 64, out: 20 },
        sha256: { fn: sha256, block: 64, out: 32 },
        sha384: { fn: (b) => sha512(b, true), block: 128, out: 48 },
        sha512: { fn: (b) => sha512(b, false), block: 128, out: 64 },
        'sha3-256': { fn: (b) => sha3(b, 136, 32), block: 136, out: 32 },
        'sha3-384': { fn: (b) => sha3(b, 104, 48), block: 104, out: 48 },
        'sha3-512': { fn: (b) => sha3(b, 72, 64), block: 72, out: 64 }
    };

    function hash(name, input) {
        const alg = ALGS[name];
        if (!alg) throw new Error('Unknown hash: ' + name);
        return alg.fn(toBytes(input));
    }

    function hmac(name, key, input) {
        const alg = ALGS[name];
        if (!alg) throw new Error('Unknown hash: ' + name);
        let k = toBytes(key);
        if (k.length > alg.block) k = alg.fn(k);
        const ipad = new Uint8Array(alg.block);
        const opad = new Uint8Array(alg.block);
        for (let i = 0; i < alg.block; i++) {
            const kb = i < k.length ? k[i] : 0;
            ipad[i] = kb ^ 0x36;
            opad[i] = kb ^ 0x5c;
        }
        const inner = alg.fn(concat(ipad, toBytes(input)));
        return alg.fn(concat(opad, inner));
    }

    const api = { toBytes, bytesToHex, md5, sha1, sha256, sha384: (b) => sha512(b, true), sha512: (b) => sha512(b, false), sha3_256: (b) => sha3(b, 136, 32), sha3_384: (b) => sha3(b, 104, 48), sha3_512: (b) => sha3(b, 72, 64), crc32, hash, hmac, algorithms: Object.keys(ALGS) };

    global.CryptoHash = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
