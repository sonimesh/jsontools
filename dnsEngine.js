/*
 * dnsEngine.js - pure DNS/email-auth parsing helpers (no network).
 * Used by dns-lookup, dns-diff and email-auth tools.
 */
(function (global) {
  'use strict';

  const TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, CAA: 257, HTTPS: 65, ANY: 255 };
  const TYPE_NAMES = {};
  Object.keys(TYPES).forEach(function (k) { TYPE_NAMES[TYPES[k]] = k; });

  const RCODE = { 0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };

  const PROVIDERS = {
    google: {
      name: 'Google',
      url: function (name, type) {
        return 'https://dns.google/resolve?name=' + encodeURIComponent(name) + '&type=' + encodeURIComponent(type);
      }
    },
    cloudflare: {
      name: 'Cloudflare',
      url: function (name, type) {
        return 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + encodeURIComponent(type);
      },
      headers: { accept: 'application/dns-json' }
    }
  };

  function typeName(t) {
    if (typeof t === 'string' && TYPES[t.toUpperCase()]) return t.toUpperCase();
    return TYPE_NAMES[t] || String(t);
  }

  function statusText(status) {
    return RCODE[status] || ('RCODE ' + status);
  }

  function cleanName(n) {
    return String(n == null ? '' : n).replace(/\.$/, '');
  }

  function normalize(json, providerName) {
    if (!json || typeof json !== 'object') throw new Error('Invalid DNS response');
    const status = typeof json.Status === 'number' ? json.Status : 0;
    function mapRecords(list) {
      return Array.isArray(list) ? list.map(function (r) {
        return {
          name: cleanName(r.name),
          type: typeName(r.type),
          ttl: typeof r.TTL === 'number' ? r.TTL : 0,
          data: String(r.data == null ? '' : r.data)
        };
      }) : [];
    }
    const question = Array.isArray(json.Question) && json.Question[0] ? {
      name: cleanName(json.Question[0].name),
      type: typeName(json.Question[0].type)
    } : null;
    return {
      provider: providerName || '',
      status: status,
      statusText: statusText(status),
      question: question,
      answer: mapRecords(json.Answer),
      authority: mapRecords(json.Authority),
      truncated: !!json.TC,
      authenticated: !!json.AD
    };
  }

  function txtStrings(data) {
    const str = String(data == null ? '' : data);
    const out = [];
    const re = /"((?:[^"\\]|\\.)*)"/g;
    let m;
    while ((m = re.exec(str))) {
      out.push(m[1].replace(/\\([\\"])/g, '$1'));
    }
    if (!out.length) {
      const t = str.trim();
      if (t) out.push(t);
    }
    return out;
  }

  function txtValue(data) {
    return txtStrings(data).join('');
  }

  function issue(level, msg) { return { level: level, msg: msg }; }
  function hasErrors(issues) { return issues.some(function (i) { return i.level === 'error'; }); }

  function parseSpf(text) {
    const record = String(text == null ? '' : text).trim();
    const issues = [];
    const mechanisms = [];
    let lookups = 0;
    let sawAll = false;
    let redirect = null;
    let exp = null;

    if (!record) {
      return { record: '', valid: false, mechanisms: [], lookups: 0, redirect: null, exp: null, issues: [issue('error', 'Empty record')] };
    }

    const tokens = record.split(/\s+/).filter(Boolean);
    let i = 0;
    if (/^v=spf1$/i.test(tokens[0])) {
      i = 1;
    } else {
      issues.push(issue('error', 'Record must begin with "v=spf1".'));
    }

    for (; i < tokens.length; i++) {
      const raw = tokens[i];
      const low = raw.toLowerCase();

      if (/^(redirect|exp)=/.test(low)) {
        const eq = raw.indexOf('=');
        const key = raw.slice(0, eq).toLowerCase();
        const val = raw.slice(eq + 1);
        if (key === 'redirect') {
          redirect = val;
          lookups++;
          if (sawAll) issues.push(issue('warn', 'redirect is ignored when an "all" mechanism is present.'));
        } else {
          exp = val;
        }
        mechanisms.push({ raw: raw, modifier: true, type: key, value: val });
        continue;
      }

      let s = raw;
      let qualifier = '+';
      if (/^[+\-~?]/.test(s)) {
        qualifier = s.charAt(0);
        s = s.slice(1);
      }

      const m = /^([a-z0-9]+)(?::([^/]*))?(?:\/(\d+))?$/i.exec(s);
      if (!m) {
        issues.push(issue('warn', 'Unrecognized token: ' + raw));
        mechanisms.push({ raw: raw, modifier: false, qualifier: qualifier, type: 'unknown', value: '', cidr: null });
        continue;
      }

      const type = m[1].toLowerCase();
      const value = m[2] == null ? '' : m[2];
      const cidr = m[3] == null ? null : Number(m[3]);

      const mech = { raw: raw, modifier: false, qualifier: qualifier, type: type, value: value, cidr: cidr };
      mechanisms.push(mech);

      if (type === 'all') {
        sawAll = true;
        if (qualifier !== '+') {
          const names = { '-': 'fail', '~': 'softfail', '?': 'neutral' };
          issues.push(issue('info', 'Policy for non-matching senders: ' + (names[qualifier] || 'pass') + ' (' + qualifier + 'all).'));
        }
      }

      if (['include', 'a', 'mx', 'ptr', 'exists'].indexOf(type) !== -1) lookups++;
      if (type === 'ptr') issues.push(issue('warn', 'ptr mechanism is deprecated and slow.'));
      if (['include', 'a', 'mx', 'ptr', 'exists', 'ip4', 'ip6', 'all'].indexOf(type) === -1) {
        issues.push(issue('warn', 'Unknown mechanism "' + type + '".'));
      }

      if ((type === 'include' || type === 'exists') && !value) issues.push(issue('error', type + ': requires a domain.'));
      if ((type === 'a' || type === 'mx') && cidr !== null && (cidr < 0 || cidr > (type === 'a' ? 32 : 32))) {
        issues.push(issue('error', 'Invalid CIDR length /' + cidr + ' on ' + type + '.'));
      }

      if (type === 'ip4') {
        const parts = value.split('.');
        const validOctets = parts.length === 4 && parts.every(function (p) {
          return /^\d{1,3}$/.test(p) && Number(p) <= 255;
        });
        if (!validOctets) issues.push(issue('warn', 'Invalid ip4 value: ' + raw));
        else if (cidr !== null && cidr > 32) issues.push(issue('error', 'Invalid ip4 CIDR /' + cidr + '.'));
      }
      if (type === 'ip6') {
        const full = value + (cidr !== null ? '/' + cidr : '');
        if (!/^[0-9a-f:]+(\/\d{1,3})?$/i.test(full)) issues.push(issue('warn', 'Invalid ip6 value: ' + raw));
        else if (cidr !== null && cidr > 128) issues.push(issue('error', 'Invalid ip6 CIDR /' + cidr + '.'));
      }

      if (/%\{/.test(raw)) issues.push(issue('info', 'Macro expansion present: ' + raw));
    }

    if (!sawAll) issues.push(issue('warn', 'No "all" mechanism (defaults to neutral).'));
    if (lookups > 10) issues.push(issue('error', 'Too many DNS lookups (' + lookups + '); the SPF limit is 10.'));
    else if (lookups > 7) issues.push(issue('warn', 'High DNS lookup count (' + lookups + '/10).'));

    return {
      record: record,
      valid: !hasErrors(issues),
      mechanisms: mechanisms,
      lookups: lookups,
      redirect: redirect,
      exp: exp,
      issues: issues
    };
  }

  function parseTags(record) {
    const tags = {};
    const order = [];
    const issues = [];
    const parts = String(record).split(';');
    parts.forEach(function (p) {
      const t = p.trim();
      if (!t) return;
      const eq = t.indexOf('=');
      if (eq === -1) {
        issues.push(issue('warn', 'Malformed tag (no "="): ' + t));
        return;
      }
      const k = t.slice(0, eq).trim().toLowerCase();
      const v = t.slice(eq + 1).trim();
      if (!k) {
        issues.push(issue('warn', 'Empty tag name in: ' + t));
        return;
      }
      if (Object.prototype.hasOwnProperty.call(tags, k)) issues.push(issue('warn', 'Duplicate tag "' + k + '".'));
      tags[k] = v;
      order.push(k);
    });
    return { tags: tags, order: order, issues: issues };
  }

  function parseDmarc(text) {
    const record = String(text == null ? '' : text).trim();
    const issues = [];
    if (!record) return { record: '', tags: {}, valid: false, issues: [issue('error', 'Empty record')] };

    const parsed = parseTags(record);
    issues.push.apply(issues, parsed.issues);
    const tags = parsed.tags;

    if (!/^DMARC1$/i.test(tags.v || '')) issues.push(issue('error', 'Version tag must be "v=DMARC1".'));
    if (parsed.order.length && parsed.order[0] !== 'v') issues.push(issue('warn', 'The "v" tag should be first.'));

    const policy = String(tags.p || '').toLowerCase();
    if (!tags.p) issues.push(issue('error', 'Policy tag "p" is required.'));
    else if (['none', 'quarantine', 'reject'].indexOf(policy) === -1) issues.push(issue('error', 'Invalid p value (none|quarantine|reject).'));
    else if (policy === 'none') issues.push(issue('warn', 'p=none only monitors; no enforcement.'));

    if (tags.pct !== undefined) {
      const n = Number(tags.pct);
      if (!Number.isInteger(n) || n < 0 || n > 100) issues.push(issue('error', 'pct must be an integer 0-100.'));
      else if (n < 100) issues.push(issue('info', 'Only ' + n + '% of messages get the policy applied.'));
    }
    ['adkim', 'aspf'].forEach(function (k) {
      if (tags[k] !== undefined) {
        const v = String(tags[k]).toLowerCase();
        if (v !== 'r' && v !== 's') issues.push(issue('warn', k + ' must be "r" (relaxed) or "s" (strict).'));
      }
    });
    ['sp'].forEach(function (k) {
      if (tags[k] !== undefined && ['none', 'quarantine', 'reject'].indexOf(String(tags[k]).toLowerCase()) === -1) {
        issues.push(issue('warn', k + ' must be none|quarantine|reject.'));
      }
    });
    if (tags.fo !== undefined) {
      const bad = String(tags.fo).split(':').filter(function (x) { return ['0', '1', 'd', 's'].indexOf(x) === -1; });
      if (bad.length) issues.push(issue('warn', 'Invalid fo value(s): ' + bad.join(', ')));
    }
    if (!tags.rua) issues.push(issue('warn', 'No rua (aggregate report) address.'));
    else if (!/^mailto:/i.test(tags.rua)) issues.push(issue('warn', 'rua should be a mailto: URI.'));
    if (tags.ruf && !/^mailto:/i.test(tags.ruf)) issues.push(issue('warn', 'ruf should be a mailto: URI.'));

    return { record: record, tags: tags, valid: !hasErrors(issues), issues: issues };
  }

  function derElement(bytes, off) {
    if (off + 2 > bytes.length) throw new Error('DER truncated');
    const tag = bytes[off++];
    let len = bytes[off++];
    if (len & 0x80) {
      const n = len & 0x7f;
      if (n === 0 || n > 4) throw new Error('Unsupported DER length');
      len = 0;
      for (let i = 0; i < n; i++) {
        if (off >= bytes.length) throw new Error('DER truncated');
        len = (len << 8) | bytes[off++];
      }
    }
    if (off + len > bytes.length) throw new Error('DER value out of range');
    return { tag: tag, len: len, start: off, end: off + len };
  }

  function rsaBitsFromPkcs1(der) {
    const seq = derElement(der, 0);
    if (seq.tag !== 0x30) throw new Error('Not a SEQUENCE');
    const int1 = derElement(der, seq.start);
    if (int1.tag !== 0x02) throw new Error('Not an INTEGER');
    let i = int1.start;
    let len = int1.len;
    while (i < int1.end && der[i] === 0) { i++; len--; }
    if (len === 0) return 0;
    let bits = len * 8;
    const first = der[i];
    for (let b = 7; b >= 0; b--) {
      if (first & (1 << b)) break;
      bits--;
    }
    return bits;
  }

  function b64ToBytes(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    if (!clean) return null;
    const bin = global.atob ? global.atob(clean) : Buffer.from(clean, 'base64').toString('binary');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function dkimKeyBits(p, keyType) {
    const der = b64ToBytes(p);
    if (!der) return null;
    const k = String(keyType || 'rsa').toLowerCase();
    if (k === 'rsa') return rsaBitsFromPkcs1(der);
    if (k === 'ed25519') return der.length === 32 ? 256 : der.length * 8;
    return null;
  }

  function parseDkim(text) {
    const record = String(text == null ? '' : text).trim();
    const issues = [];
    if (!record) return { record: '', tags: {}, valid: false, keyType: '', keyBits: null, issues: [issue('error', 'Empty record')] };

    const parsed = parseTags(record);
    issues.push.apply(issues, parsed.issues);
    const tags = parsed.tags;

    if (tags.v !== undefined) {
      if (!/^DKIM1$/i.test(tags.v)) issues.push(issue('error', 'v must be DKIM1 when present.'));
      if (parsed.order[0] !== 'v') issues.push(issue('warn', 'The "v" tag must be first when present.'));
    }

    const keyType = String(tags.k || 'rsa').toLowerCase();
    if (['rsa', 'ed25519'].indexOf(keyType) === -1) issues.push(issue('warn', 'Unsupported key type "' + keyType + '" (expected rsa or ed25519).'));

    let keyBits = null;
    if (tags.p === undefined) {
      issues.push(issue('error', 'Key tag "p" is required.'));
    } else if (tags.p === '') {
      issues.push(issue('info', 'Empty p= means this key is revoked.'));
    } else {
      try {
        keyBits = dkimKeyBits(tags.p, keyType);
        if (keyType === 'rsa' && keyBits) {
          if (keyBits < 1024) issues.push(issue('error', 'Weak RSA key (' + keyBits + ' bits); use 2048+.'));
          else if (keyBits < 2048) issues.push(issue('warn', 'RSA key is ' + keyBits + ' bits; 2048+ recommended.'));
        }
        if (keyType === 'ed25519' && keyBits !== 256) issues.push(issue('warn', 'Ed25519 key should be 32 bytes.'));
      } catch (e) {
        issues.push(issue('error', 'Cannot decode key: ' + e.message));
      }
    }

    if (tags.t !== undefined) {
      const flags = String(tags.t);
      if (flags.indexOf('y') !== -1) issues.push(issue('warn', 't=y (testing mode) is set.'));
      if (flags.indexOf('s') !== -1) issues.push(issue('info', 't=s requires the domain to exactly match.'));
    }
    if (tags.h !== undefined && !/^[a-z0-9:\-]+$/i.test(tags.h)) issues.push(issue('warn', 'Invalid h= hash list.'));

    return { record: record, tags: tags, valid: !hasErrors(issues), keyType: keyType, keyBits: keyBits, issues: issues };
  }

  function recordKey(r) {
    return String(r.type).toUpperCase() + '|' + cleanName(r.name).toLowerCase() + '|' + String(r.data);
  }

  function diffRecords(a, b) {
    const left = Array.isArray(a) ? a : [];
    const right = Array.isArray(b) ? b : [];
    const aKeys = {};
    const bKeys = {};
    left.forEach(function (r) { aKeys[recordKey(r)] = (aKeys[recordKey(r)] || 0) + 1; });
    right.forEach(function (r) { bKeys[recordKey(r)] = (bKeys[recordKey(r)] || 0) + 1; });

    const removed = [];
    const added = [];
    Object.keys(aKeys).forEach(function (k) {
      const n = aKeys[k] - (bKeys[k] || 0);
      for (let i = 0; i < n; i++) removed.push(byKey(k));
    });
    Object.keys(bKeys).forEach(function (k) {
      const n = bKeys[k] - (aKeys[k] || 0);
      for (let i = 0; i < n; i++) added.push(byKey(k));
    });

    function byKey(k) {
      const parts = k.split('|');
      return { type: parts[0], name: parts[1], data: parts.slice(2).join('|') };
    }
    return { added: added, removed: removed, same: left.length - removed.length };
  }

  function displayRecord(r) {
    const t = String(r.type).toUpperCase();
    const d = r.data;
    if (t === 'MX') {
      const m = /^(\d+)\s+(.+)$/.exec(d);
      if (m) return { priority: Number(m[1]), value: cleanName(m[2]) };
    }
    if (t === 'TXT') return { priority: null, value: txtValue(d) };
    return { priority: null, value: d };
  }

  // Short-lived response cache (60s) so repeat lookups skip the DoH providers.
  const CACHE_TTL_MS = 60000;
  const responseCache = new Map();

  function cacheGet(key) {
    const hit = responseCache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.at > CACHE_TTL_MS) {
      responseCache.delete(key);
      return null;
    }
    return hit.value;
  }

  function cacheSet(key, value) {
    responseCache.set(key, { at: Date.now(), value: value });
  }

  function clearCache() {
    responseCache.clear();
  }

  const api = {
    TYPES: TYPES,
    TYPE_NAMES: TYPE_NAMES,
    RCODE: RCODE,
    PROVIDERS: PROVIDERS,
    typeName: typeName,
    statusText: statusText,
    normalize: normalize,
    txtStrings: txtStrings,
    txtValue: txtValue,
    parseSpf: parseSpf,
    parseDmarc: parseDmarc,
    parseDkim: parseDkim,
    dkimKeyBits: dkimKeyBits,
    diffRecords: diffRecords,
    displayRecord: displayRecord,
    cacheGet: cacheGet,
    cacheSet: cacheSet,
    clearCache: clearCache,
    buildUrl: function (provider, name, type) {
      const p = PROVIDERS[provider] || PROVIDERS.google;
      return p.url(name, type);
    }
  };

  global.DNSEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
