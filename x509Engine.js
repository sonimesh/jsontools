/*
 * x509Engine.js - minimal DER / X.509 certificate parser and chain verifier.
 * No external dependencies. Used by the certificate tools.
 */
(function (global) {
  'use strict';

  const HASH = (global.CryptoHash) || (typeof require === 'function' ? require('./cryptoHash.js') : null);

  const OID_NAMES = {
    '2.5.4.3': 'CN', '2.5.4.4': 'SN', '2.5.4.5': 'serialNumber', '2.5.4.6': 'C',
    '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.9': 'street', '2.5.4.10': 'O',
    '2.5.4.11': 'OU', '2.5.4.12': 'title', '2.5.4.42': 'GN', '2.5.4.43': 'initials',
    '2.5.4.46': 'dnQualifier', '2.5.4.65': 'pseudonym', '1.2.840.113549.1.9.1': 'emailAddress',
    '0.9.2342.19200300.100.1.25': 'DC', '0.9.2342.19200300.100.1.1': 'UID', '2.5.4.97': 'organizationIdentifier'
  };

  const EXT_NAMES = {
    '2.5.29.14': 'subjectKeyIdentifier', '2.5.29.15': 'keyUsage', '2.5.29.17': 'subjectAltName',
    '2.5.29.18': 'issuerAltName', '2.5.29.19': 'basicConstraints', '2.5.29.30': 'nameConstraints',
    '2.5.29.31': 'cRLDistributionPoints', '2.5.29.32': 'certificatePolicies', '2.5.29.33': 'policyMappings',
    '2.5.29.35': 'authorityKeyIdentifier', '2.5.29.36': 'policyConstraints', '2.5.29.37': 'extKeyUsage',
    '2.5.29.46': 'freshestCRL', '2.5.29.54': 'inhibitAnyPolicy', '1.3.6.1.5.5.7.1.1': 'authorityInfoAccess',
    '1.3.6.1.5.5.7.1.11': 'subjectInfoAccess', '1.3.6.1.4.1.11129.2.4.2': 'signedCertificateTimestampList',
    '1.3.6.1.5.5.7.48.1.5': 'ocspNoCheck', '1.3.6.1.4.1.11129.2.4.3': 'certificateTransparency'
  };

  const SIG_ALGS = {
    '1.2.840.113549.1.1.4': 'md5WithRSAEncryption', '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
    '1.2.840.113549.1.1.10': 'RSASSA-PSS', '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
    '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption', '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
    '1.2.840.113549.1.1.14': 'sha224WithRSAEncryption', '1.2.840.10045.4.1': 'ecdsa-with-SHA1',
    '1.2.840.10045.4.3.1': 'ecdsa-with-SHA224', '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
    '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384', '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
    '1.3.101.112': 'Ed25519', '1.3.101.113': 'Ed448'
  };

  const KEY_ALGS = {
    '1.2.840.113549.1.1.1': 'RSA', '1.2.840.113549.1.1.10': 'RSASSA-PSS',
    '1.2.840.10045.2.1': 'EC', '1.3.101.112': 'Ed25519', '1.3.101.113': 'Ed448',
    '1.2.840.113549.1.3.1': 'DSA'
  };

  const CURVES = {
    '1.2.840.10045.3.1.7': { name: 'P-256', bits: 256 },
    '1.3.132.0.34': { name: 'P-384', bits: 384 },
    '1.3.132.0.35': { name: 'P-521', bits: 521 },
    '1.2.840.10045.3.1.1': { name: 'P-192', bits: 192 },
    '1.3.132.0.33': { name: 'P-224', bits: 224 },
    '1.3.132.0.10': { name: 'secp256k1', bits: 256 }
  };

  const EKU_NAMES = {
    '1.3.6.1.5.5.7.3.1': 'serverAuth', '1.3.6.1.5.5.7.3.2': 'clientAuth',
    '1.3.6.1.5.5.7.3.3': 'codeSigning', '1.3.6.1.5.5.7.3.4': 'emailProtection',
    '1.3.6.1.5.5.7.3.5': 'ipsecEndSystem', '1.3.6.1.5.5.7.3.6': 'ipsecTunnel',
    '1.3.6.1.5.5.7.3.7': 'ipsecUser', '1.3.6.1.5.5.7.3.8': 'timeStamping',
    '1.3.6.1.5.5.7.3.9': 'OCSPSigning', '1.3.6.1.5.5.7.3.10': 'dvcs',
    '2.5.29.37.0': 'anyExtendedKeyUsage', '1.3.6.1.4.1.311.10.3.3': 'msSGC'
  };

  const KU_BITS = ['digitalSignature', 'contentCommitment', 'keyEncipherment', 'dataEncipherment',
    'keyAgreement', 'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly'];

  function b64ToBytes(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = global.atob ? global.atob(clean) : Buffer.from(clean, 'base64').toString('binary');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  function hexColon(hex) {
    return hex.replace(/(..)(?=.)/g, '$1:');
  }

  function utf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function parsePem(text) {
    const blocks = [];
    const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
    let m;
    while ((m = re.exec(String(text)))) {
      const type = m[1].trim();
      const b64 = m[2].replace(/[^A-Za-z0-9+/=]/g, '');
      if (!b64) continue;
      try { blocks.push({ type: type, der: b64ToBytes(b64) }); } catch (e) { /* skip */ }
    }
    if (!blocks.length) {
      const b64 = String(text).replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
      if (b64.length > 100) {
        try { blocks.push({ type: 'CERTIFICATE', der: b64ToBytes(b64) }); } catch (e) { /* ignore */ }
      }
    }
    return blocks;
  }

  function readNode(bytes, offset, limit) {
    if (offset + 2 > bytes.length) throw new Error('DER truncated');
    const tagByte = bytes[offset];
    const cls = tagByte >> 6;
    const constructed = (tagByte & 0x20) !== 0;
    let tag = tagByte & 0x1f;
    let off = offset + 1;
    if (tag === 0x1f) {
      tag = 0;
      let b;
      do {
        if (off >= bytes.length) throw new Error('DER tag truncated');
        b = bytes[off++];
        tag = (tag << 7) | (b & 0x7f);
      } while (b & 0x80);
    }
    if (off >= bytes.length) throw new Error('DER length missing');
    let len = bytes[off++];
    if (len & 0x80) {
      const n = len & 0x7f;
      if (n === 0 || n > 4) throw new Error('Unsupported DER length');
      len = 0;
      for (let i = 0; i < n; i++) {
        if (off >= bytes.length) throw new Error('DER length truncated');
        len = (len << 8) | bytes[off++];
      }
    }
    const start = off;
    const end = start + len;
    if (end > bytes.length || end > limit) throw new Error('DER element out of range');
    const node = { cls: cls, constructed: constructed, tag: tag, offset: offset, start: start, end: end, length: len };
    if (constructed) {
      node.children = [];
      let p = start;
      while (p < end) {
        const child = readNode(bytes, p, end);
        node.children.push(child);
        p = child.end;
        if (child.length === 0 && child.constructed) break;
      }
    }
    return node;
  }

  function parseDer(bytes) {
    return readNode(bytes, 0, bytes.length);
  }

  function isUniversal(node, tag) {
    return node && node.cls === 0 && node.tag === tag;
  }

  function decodeOid(bytes, node) {
    const values = [];
    let v = 0;
    for (let i = node.start; i < node.end; i++) {
      const b = bytes[i];
      v = (v << 7) | (b & 0x7f);
      if (!(b & 0x80)) { values.push(v); v = 0; }
    }
    if (!values.length) return '';
    const first = values.shift();
    let a1;
    let a2;
    if (first < 40) { a1 = 0; a2 = first; }
    else if (first < 80) { a1 = 1; a2 = first - 40; }
    else { a1 = 2; a2 = first - 80; }
    return [a1, a2].concat(values).join('.');
  }

  function decodeString(bytes, node) {
    if (!node) return '';
    if (node.tag === 30) {
      let s = '';
      for (let i = node.start; i + 1 < node.end; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      return s;
    }
    return utf8(bytes.subarray(node.start, node.end));
  }

  function decodeInt(bytes, node) {
    let hex = '';
    for (let i = node.start; i < node.end; i++) hex += bytes[i].toString(16).padStart(2, '0');
    let num = null;
    if (node.length > 0 && node.length <= 6) {
      num = 0;
      for (let i = node.start; i < node.end; i++) num = num * 256 + bytes[i];
    }
    return { hex: hex, num: num };
  }

  function decodeTime(node, bytes) {
    const raw = utf8(bytes.subarray(node.start, node.end));
    let m;
    if (node.tag === 23) {
      m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(raw);
      if (!m) return { raw: raw, date: null };
      let year = Number(m[1]);
      year += year < 50 ? 2000 : 1900;
      return { raw: raw, date: new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0))) };
    }
    if (node.tag === 24) {
      m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?Z$/.exec(raw);
      if (!m) return { raw: raw, date: null };
      return { raw: raw, date: new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0))) };
    }
    return { raw: raw, date: null };
  }

  function bitStringPayload(bytes, node) {
    const unused = bytes[node.start];
    return { unusedBits: unused, data: bytes.subarray(node.start + 1, node.end) };
  }

  function octetPayload(bytes, node) {
    return bytes.subarray(node.start, node.end);
  }

  function rsaBits(der) {
    const seq = readNode(der, 0, der.length);
    if (!isUniversal(seq, 16)) throw new Error('RSA key is not a SEQUENCE');
    const int1 = readNode(der, seq.start, seq.end);
    if (!isUniversal(int1, 2)) throw new Error('RSA modulus missing');
    let i = int1.start;
    let len = int1.length;
    while (i < int1.end && der[i] === 0) { i++; len--; }
    if (!len) return 0;
    let bits = len * 8;
    const first = der[i];
    for (let b = 7; b >= 0; b--) {
      if (first & (1 << b)) break;
      bits--;
    }
    return bits;
  }

  function parseName(bytes, node) {
    const attrs = [];
    if (!node || !node.children) return attrs;
    node.children.forEach((set) => {
      if (!set.children) return;
      set.children.forEach((ava) => {
        if (!ava.children || ava.children.length < 2) return;
        const oid = decodeOid(bytes, ava.children[0]);
        attrs.push({
          oid: oid,
          name: OID_NAMES[oid] || oid,
          value: decodeString(bytes, ava.children[1])
        });
      });
    });
    return attrs;
  }

  function nameToString(attrs) {
    return attrs.map((a) => a.name + '=' + a.value).join(', ');
  }

  function nameValue(attrs, key) {
    const found = attrs.find((a) => a.name === key);
    return found ? found.value : '';
  }

  function parseSpki(bytes, node) {
    const alg = node.children[0];
    const algOid = decodeOid(bytes, alg.children[0]);
    let keyType = KEY_ALGS[algOid] || algOid;
    let curve = null;
    let curveBits = null;
    if (algOid === '1.2.840.10045.2.1' && alg.children[1]) {
      const curveOid = decodeOid(bytes, alg.children[1]);
      const info = CURVES[curveOid];
      curve = info ? info.name : curveOid;
      curveBits = info ? info.bits : null;
    }
    const bits = bitStringPayload(bytes, node.children[1]);
    let keyBits = null;
    if (keyType === 'RSA' || keyType === 'RSASSA-PSS') {
      try { keyBits = rsaBits(bits.data); } catch (e) { keyBits = null; }
    } else if (keyType === 'EC') {
      keyBits = curveBits;
    } else if (keyType === 'Ed25519') {
      keyBits = 256;
    } else if (keyType === 'Ed448') {
      keyBits = 456;
    }
    return {
      algorithmOid: algOid,
      keyType: keyType,
      curve: curve,
      keyBits: keyBits,
      keyBytes: bits.data,
      spkiDer: bytes.subarray(node.offset, node.end)
    };
  }

  function parseGeneralNames(bytes, raw) {
    const out = [];
    let root;
    try { root = parseDer(raw); } catch (e) { return out; }
    (root.children || []).forEach((node) => {
      const content = utf8(bytes.length ? raw.subarray(node.start, node.end) : raw.subarray(node.start, node.end));
      switch (node.tag) {
        case 1: out.push({ type: 'email', value: content }); break;
        case 2: out.push({ type: 'dns', value: content }); break;
        case 6: out.push({ type: 'uri', value: content }); break;
        case 7: {
          const ip = raw.subarray(node.start, node.end);
          if (ip.length === 4) out.push({ type: 'ip', value: Array.prototype.join.call(ip, '.') });
          else if (ip.length === 16) {
            const groups = [];
            for (let i = 0; i < 16; i += 2) groups.push(((ip[i] << 8) | ip[i + 1]).toString(16));
            out.push({ type: 'ip', value: groups.join(':') });
          } else out.push({ type: 'ip', value: bytesToHex(ip) });
          break;
        }
        case 4: out.push({ type: 'dirName', value: nameToString(parseName(raw, node.children && node.children[0])) }); break;
        default: out.push({ type: 'other', value: content });
      }
    });
    return out;
  }

  function parseKeyUsage(raw) {
    let root;
    try { root = parseDer(raw); } catch (e) { return []; }
    const payload = bitStringPayload(raw, root);
    const names = [];
    for (let i = 0; i < KU_BITS.length; i++) {
      const byte = payload.data[Math.floor(i / 8)];
      if (byte === undefined) break;
      if (byte & (0x80 >> (i % 8))) names.push(KU_BITS[i]);
    }
    return names;
  }

  function parseEku(raw) {
    let root;
    try { root = parseDer(raw); } catch (e) { return []; }
    return (root.children || []).map((n) => {
      const oid = decodeOid(raw, n);
      return EKU_NAMES[oid] || oid;
    });
  }

  function parseBasicConstraints(raw) {
    let root;
    try { root = parseDer(raw); } catch (e) { return { ca: false, pathLen: null }; }
    let ca = false;
    let pathLen = null;
    (root.children || []).forEach((n) => {
      if (isUniversal(n, 1)) ca = raw[n.start] !== 0;
      else if (isUniversal(n, 2)) pathLen = decodeInt(raw, n).num;
    });
    return { ca: ca, pathLen: pathLen };
  }

  function parseAki(bytes, raw) {
    let root;
    try { root = parseDer(raw); } catch (e) { return { keyId: null, issuer: null, serial: null }; }
    const out = { keyId: null, issuer: null, serial: null };
    (root.children || []).forEach((n) => {
      if (n.tag === 0) out.keyId = bytesToHex(raw.subarray(n.start, n.end));
      else if (n.tag === 1 && n.children) out.issuer = parseName(raw, n.children[0]);
      else if (n.tag === 2) out.serial = decodeInt(raw, n).hex;
    });
    return out;
  }

  function parseExtension(bytes, node) {
    const oid = decodeOid(bytes, node.children[0]);
    let idx = 1;
    let critical = false;
    if (isUniversal(node.children[idx], 1)) {
      critical = bytes[node.children[idx].start] !== 0;
      idx++;
    }
    const raw = octetPayload(bytes, node.children[idx]);
    const ext = {
      oid: oid,
      name: EXT_NAMES[oid] || oid,
      critical: critical,
      raw: raw
    };
    if (oid === '2.5.29.17' || oid === '2.5.29.18') ext.generalNames = parseGeneralNames(bytes, raw);
    else if (oid === '2.5.29.19') Object.assign(ext, parseBasicConstraints(raw));
    else if (oid === '2.5.29.15') ext.keyUsage = parseKeyUsage(raw);
    else if (oid === '2.5.29.37') ext.extKeyUsage = parseEku(raw);
    else if (oid === '2.5.29.14') {
      try {
        const inner = parseDer(raw);
        ext.keyId = bytesToHex(raw.subarray(inner.start, inner.end));
      } catch (e) { ext.keyId = bytesToHex(raw); }
    } else if (oid === '2.5.29.35') ext.aki = parseAki(bytes, raw);
    return ext;
  }

  function parseCertificate(der) {
    const root = parseDer(der);
    if (!isUniversal(root, 16) || !root.children || root.children.length < 3) throw new Error('Not a DER certificate');
    const tbs = root.children[0];
    const sigAlgNode = root.children[1];
    const sigBits = bitStringPayload(der, root.children[2]).data;
    if (!tbs.children) throw new Error('Malformed tbsCertificate');

    let idx = 0;
    let version = 1;
    if (tbs.children[0].cls === 2 && tbs.children[0].tag === 0) {
      const v = tbs.children[0].children[0];
      version = (decodeInt(der, v).num || 0) + 1;
      idx++;
    }
    const serialNode = tbs.children[idx++];
    idx++; // signature AlgorithmIdentifier (duplicate)
    const issuerAttrs = parseName(der, tbs.children[idx++]);
    const validity = tbs.children[idx++];
    const nb = decodeTime(validity.children[0], der);
    const na = decodeTime(validity.children[1], der);
    const subjectAttrs = parseName(der, tbs.children[idx++]);
    const spki = parseSpki(der, tbs.children[idx++]);

    const extensions = [];
    for (; idx < tbs.children.length; idx++) {
      const n = tbs.children[idx];
      if (n.cls === 2 && n.tag === 3 && n.children && n.children[0]) {
        (n.children[0].children || []).forEach((ext) => extensions.push(parseExtension(der, ext)));
      }
    }

    const sigAlgOid = decodeOid(der, sigAlgNode.children[0]);
    const extByName = {};
    extensions.forEach((e) => { extByName[e.name] = e; });

    return {
      version: version,
      serial: decodeInt(der, serialNode).hex,
      subject: subjectAttrs,
      subjectString: nameToString(subjectAttrs),
      issuer: issuerAttrs,
      issuerString: nameToString(issuerAttrs),
      notBefore: nb,
      notAfter: na,
      spki: spki,
      signatureAlgorithmOid: sigAlgOid,
      signatureAlgorithm: SIG_ALGS[sigAlgOid] || sigAlgOid,
      signature: sigBits,
      tbsDer: der.subarray(tbs.offset, tbs.end),
      der: der,
      extensions: extensions,
      extByName: extByName,
      sans: (extByName.subjectAltName && extByName.subjectAltName.generalNames) || [],
      isCA: !!(extByName.basicConstraints && extByName.basicConstraints.ca),
      pathLen: extByName.basicConstraints ? extByName.basicConstraints.pathLen : null,
      keyUsage: (extByName.keyUsage && extByName.keyUsage.keyUsage) || [],
      extKeyUsage: (extByName.extKeyUsage && extByName.extKeyUsage.extKeyUsage) || [],
      subjectKeyId: (extByName.subjectKeyIdentifier && extByName.subjectKeyIdentifier.keyId) || null,
      authorityKeyId: (extByName.authorityKeyIdentifier && extByName.authorityKeyIdentifier.aki && extByName.authorityKeyIdentifier.aki.keyId) || null
    };
  }

  function sha256Hex(der) {
    if (!HASH) throw new Error('CryptoHash is unavailable');
    return bytesToHex(HASH.sha256(der));
  }

  function sha1Hex(der) {
    if (!HASH) throw new Error('CryptoHash is unavailable');
    return bytesToHex(HASH.sha1(der));
  }

  function inspect(der, now) {
    const cert = parseCertificate(der);
    const current = now ? new Date(now) : new Date();
    const nb = cert.notBefore.date;
    const na = cert.notAfter.date;
    const msPerDay = 86400000;
    const daysRemaining = na ? Math.floor((na.getTime() - current.getTime()) / msPerDay) : null;
    cert.notBeforeDate = nb;
    cert.notAfterDate = na;
    cert.daysRemaining = daysRemaining;
    cert.expired = !!(na && na.getTime() < current.getTime());
    cert.notYetValid = !!(nb && nb.getTime() > current.getTime());
    cert.selfIssued = cert.subjectString === cert.issuerString;
    cert.fingerprint256 = sha256Hex(der);
    cert.fingerprint1 = sha1Hex(der);
    return cert;
  }

  function inspectPem(text, now) {
    const blocks = parsePem(text);
    return blocks.map((b) => {
      const cert = inspect(b.der, now);
      cert.pemType = b.type;
      return cert;
    });
  }

  function formatDate(date) {
    return date && !isNaN(date.getTime()) ? date.toISOString().replace('.000Z', 'Z') : 'invalid';
  }

  function isSelfSigned(cert) {
    return cert.subjectString === cert.issuerString;
  }

  function orderChain(certs) {
    if (!certs.length) return [];
    const remaining = certs.slice();
    const used = new Set();
    let start = remaining.find((c) => !remaining.some((o) => o !== c && o.issuerString === c.subjectString));
    if (!start) start = remaining.find((c) => isSelfSigned(c)) || remaining[0];
    const ordered = [start];
    used.add(start);
    let current = start;
    while (ordered.length < certs.length) {
      const next = remaining.find((c) => !used.has(c) && c.subjectString === current.issuerString);
      if (!next) break;
      ordered.push(next);
      used.add(next);
      current = next;
    }
    remaining.forEach((c) => { if (!used.has(c)) ordered.push(c); });
    return ordered;
  }

  function webCryptoParams(sigAlg) {
    if (/^sha1/i.test(sigAlg)) return { kind: 'rsa', hash: 'SHA-1' };
    if (/^sha224/i.test(sigAlg)) return { kind: 'rsa', hash: 'SHA-224' };
    if (/^sha256/i.test(sigAlg)) return { kind: 'rsa', hash: 'SHA-256' };
    if (/^sha384/i.test(sigAlg)) return { kind: 'rsa', hash: 'SHA-384' };
    if (/^sha512/i.test(sigAlg)) return { kind: 'rsa', hash: 'SHA-512' };
    if (/^md5/i.test(sigAlg)) return { kind: 'rsa', hash: null };
    if (/^ecdsa-with-SHA1/i.test(sigAlg)) return { kind: 'ec', hash: 'SHA-1' };
    if (/^ecdsa-with-SHA224/i.test(sigAlg)) return { kind: 'ec', hash: 'SHA-224' };
    if (/^ecdsa-with-SHA256/i.test(sigAlg)) return { kind: 'ec', hash: 'SHA-256' };
    if (/^ecdsa-with-SHA384/i.test(sigAlg)) return { kind: 'ec', hash: 'SHA-384' };
    if (/^ecdsa-with-SHA512/i.test(sigAlg)) return { kind: 'ec', hash: 'SHA-512' };
    if (sigAlg === 'Ed25519') return { kind: 'ed25519', hash: null };
    if (sigAlg === 'Ed448') return { kind: 'ed448', hash: null };
    return { kind: 'unknown', hash: null };
  }

  async function verifyLink(child, issuer, subtle) {
    const result = {
      signatureValid: null,
      reason: '',
      nameMatch: child.issuerString === issuer.subjectString,
      issuerCA: issuer.isCA,
      issuerHasKeyCertSign: !issuer.keyUsage.length || issuer.keyUsage.indexOf('keyCertSign') !== -1,
      issuerExpired: issuer.expired === true,
      keyIdMatch: null
    };
    if (!result.nameMatch) result.reason = 'Issuer name does not match the issuer certificate subject.';
    if (!result.issuerCA) result.reason += (result.reason ? ' ' : '') + 'Issuer is not a CA (basicConstraints CA=false).';
    if (!result.issuerHasKeyCertSign) result.reason += (result.reason ? ' ' : '') + 'Issuer keyUsage lacks keyCertSign.';
    if (child.authorityKeyId && issuer.subjectKeyId) {
      result.keyIdMatch = child.authorityKeyId.toLowerCase() === issuer.subjectKeyId.toLowerCase();
      if (!result.keyIdMatch) result.reason += (result.reason ? ' ' : '') + 'Authority key identifier does not match issuer subject key identifier.';
    }
    const params = webCryptoParams(child.signatureAlgorithm);
    if (!subtle) { result.reason += (result.reason ? ' ' : '') + 'WebCrypto unavailable; signature not verified.'; return result; }
    if (params.kind === 'unknown' || params.hash === null) {
      result.reason += (result.reason ? ' ' : '') + 'Unsupported signature algorithm for verification.';
      return result;
    }
    try {
      let key;
      let algo;
      if (params.kind === 'rsa') {
        key = await subtle.importKey('spki', issuer.spki.spkiDer, { name: 'RSASSA-PKCS1-v1_5', hash: params.hash }, false, ['verify']);
        algo = { name: 'RSASSA-PKCS1-v1_5' };
      } else if (params.kind === 'ec') {
        key = await subtle.importKey('spki', issuer.spki.spkiDer, { name: 'ECDSA', namedCurve: issuer.spki.curve || 'P-256' }, false, ['verify']);
        algo = { name: 'ECDSA', hash: params.hash };
      } else {
        key = await subtle.importKey('spki', issuer.spki.spkiDer, { name: 'Ed25519' }, false, ['verify']);
        algo = { name: 'Ed25519' };
      }
      result.signatureValid = await subtle.verify(algo, key, child.signature, child.tbsDer);
      if (!result.signatureValid) result.reason += (result.reason ? ' ' : '') + 'Signature verification failed.';
    } catch (e) {
      result.signatureValid = null;
      result.reason += (result.reason ? ' ' : '') + 'Verification error: ' + e.message;
    }
    return result;
  }

  async function verifyChain(certs, subtle) {
    const ordered = orderChain(certs);
    const links = [];
    for (let i = 0; i < ordered.length; i++) {
      const cert = ordered[i];
      const issuer = i + 1 < ordered.length ? ordered[i + 1] : null;
      const selfSigned = isSelfSigned(cert);
      if (issuer) {
        const link = await verifyLink(cert, issuer, subtle);
        link.child = cert.subjectString;
        link.issuer = issuer.subjectString;
        link.selfSigned = false;
        links.push(link);
      } else if (selfSigned) {
        const link = await verifyLink(cert, cert, subtle);
        link.child = cert.subjectString;
        link.issuer = cert.subjectString;
        link.selfSigned = true;
        links.push(link);
      } else {
        links.push({
          child: cert.subjectString,
          issuer: cert.issuerString,
          selfSigned: false,
          signatureValid: null,
          reason: 'No issuer certificate supplied.',
          nameMatch: false,
          issuerCA: false,
          issuerHasKeyCertSign: false,
          issuerExpired: false,
          keyIdMatch: null
        });
      }
    }
    const complete = links.length > 0 && links.every((l) => l.nameMatch && l.signatureValid === true);
    return { ordered: ordered, links: links, complete: complete };
  }

  const api = {
    parsePem: parsePem,
    parseDer: parseDer,
    parseCertificate: parseCertificate,
    inspect: inspect,
    inspectPem: inspectPem,
    orderChain: orderChain,
    verifyChain: verifyChain,
    verifyLink: verifyLink,
    nameToString: nameToString,
    nameValue: nameValue,
    formatDate: formatDate,
    isSelfSigned: isSelfSigned,
    sha256Hex: sha256Hex,
    sha1Hex: sha1Hex,
    hexColon: hexColon,
    bytesToHex: bytesToHex,
    OID_NAMES: OID_NAMES,
    EXT_NAMES: EXT_NAMES,
    KEY_ALGS: KEY_ALGS,
    SIG_ALGS: SIG_ALGS
  };

  global.X509Engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
