/*
 * protocolEngine.js - offline frame parsers for HTTP/2, HTTP/3 and WebSocket.
 * Inputs are hex or base64 byte dumps. No network.
 */
(function (global) {
  'use strict';

  const H2_TYPES = { 0: 'DATA', 1: 'HEADERS', 2: 'PRIORITY', 3: 'RST_STREAM', 4: 'SETTINGS', 5: 'PUSH_PROMISE', 6: 'PING', 7: 'GOAWAY', 8: 'WINDOW_UPDATE', 9: 'CONTINUATION' };
  const H2_SETTINGS = { 1: 'HEADER_TABLE_SIZE', 2: 'ENABLE_PUSH', 3: 'MAX_CONCURRENT_STREAMS', 4: 'INITIAL_WINDOW_SIZE', 5: 'MAX_FRAME_SIZE', 6: 'MAX_HEADER_LIST_SIZE', 8: 'ENABLE_CONNECT_PROTOCOL', 9: 'NO_RFC7540_PRIORITIES' };
  const H2_ERRORS = { 0: 'NO_ERROR', 1: 'PROTOCOL_ERROR', 2: 'INTERNAL_ERROR', 3: 'FLOW_CONTROL_ERROR', 4: 'SETTINGS_TIMEOUT', 5: 'STREAM_CLOSED', 6: 'FRAME_SIZE_ERROR', 7: 'REFUSED_STREAM', 8: 'CANCEL', 9: 'COMPRESSION_ERROR', 10: 'CONNECT_ERROR', 11: 'ENHANCE_YOUR_CALM', 12: 'INADEQUATE_SECURITY', 13: 'HTTP_1_1_REQUIRED' };

  const H3_TYPES = { 0x0: 'DATA', 0x1: 'HEADERS', 0x2: 'CANCEL_PUSH', 0x3: 'SETTINGS', 0x4: 'PUSH_PROMISE', 0x5: 'GOAWAY', 0x7: 'MAX_PUSH_ID', 0xd: 'DUPLICATE_PUSH' };
  const H3_SETTINGS = { 0x1: 'QPACK_MAX_TABLE_CAPACITY', 0x6: 'MAX_FIELD_SECTION_SIZE', 0x7: 'QPACK_BLOCKED_STREAMS', 0x8: 'ENABLE_CONNECT_PROTOCOL', 0x33: 'H3_DATAGRAM' };

  const WS_OPCODES = { 0: 'CONTINUATION', 1: 'TEXT', 2: 'BINARY', 8: 'CLOSE', 9: 'PING', 10: 'PONG' };
  const H2_PREFACE = 'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n';

  function bytesToHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  function utf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function isPrintable(bytes) {
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (b === 9 || b === 10 || b === 13) continue;
      if (b < 32 || b === 127) return false;
    }
    return true;
  }

  function b64ToBytes(str) {
    const clean = str.replace(/\s+/g, '');
    const bin = global.atob ? global.atob(clean) : Buffer.from(clean, 'base64').toString('binary');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function toBytes(input, format) {
    let text = String(input == null ? '' : input).trim();
    if (!text) return new Uint8Array(0);
    if (/^PRI \* HTTP\/2\.0/.test(text)) {
      text = text.replace(/^PRI \* HTTP\/2\.0\r?\n\r?\nSM\r?\n\r?\n?/, '').trim();
    }
    let fmt = format && format !== 'auto' ? format : null;
    if (!fmt) {
      const compact = text.replace(/[\s:,-]/g, '').replace(/^0x/i, '');
      if (/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0) fmt = 'hex';
      else fmt = 'base64';
    }
    if (fmt === 'hex') {
      const compact = text.replace(/[\s:,-]/g, '').replace(/^0x/i, '');
      if (!/^[0-9a-fA-F]*$/.test(compact) || compact.length % 2 !== 0) throw new Error('Invalid hex input');
      const out = new Uint8Array(compact.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = parseInt(compact.substr(i * 2, 2), 16);
      return out;
    }
    if (fmt === 'base64') {
      try { return b64ToBytes(text); } catch (e) { throw new Error('Invalid base64 input'); }
    }
    return new TextEncoder ? new TextEncoder().encode(text) : Uint8Array.from(Buffer.from(text, 'utf8'));
  }

  function readVarint(bytes, offset) {
    if (offset >= bytes.length) throw new Error('Varint truncated');
    const first = bytes[offset];
    const len = 1 << (first >> 6);
    if (offset + len > bytes.length) throw new Error('Varint truncated');
    let value = first & 0x3f;
    for (let i = 1; i < len; i++) value = value * 256 + bytes[offset + i];
    return { value: value, length: len, next: offset + len };
  }

  function hexPreview(bytes, max) {
    const n = Math.min(bytes.length, max || 32);
    let out = '';
    for (let i = 0; i < n; i++) out += (i ? ' ' : '') + bytes[i].toString(16).padStart(2, '0');
    return out + (bytes.length > n ? ' …' : '');
  }

  function flagNames(type, flags) {
    const names = [];
    if (type === 0 || type === 1 || type === 9) {
      if (flags & 0x1) names.push('END_STREAM');
      if (flags & 0x4) names.push('END_HEADERS');
      if (flags & 0x8) names.push('PADDED');
      if (flags & 0x20) names.push('PRIORITY');
    }
    if (type === 4 && (flags & 0x1)) names.push('ACK');
    if (type === 6 && (flags & 0x1)) names.push('ACK');
    if (type === 5 && (flags & 0x4)) names.push('END_HEADERS');
    return names;
  }

  function parseH2Frame(type, flags, streamId, payload) {
    const base = { type: type, typeName: H2_TYPES[type] || ('UNKNOWN(0x' + type.toString(16) + ')'), flags: flags, flagNames: flagNames(type, flags), streamId: streamId, length: payload.length };
    if (type === 4 && payload.length >= 6 && !(flags & 0x1)) {
      const settings = [];
      for (let i = 0; i + 6 <= payload.length; i += 6) {
        const id = (payload[i] << 8) | payload[i + 1];
        const value = ((payload[i + 2] << 24) >>> 0) + (payload[i + 3] << 16) + (payload[i + 4] << 8) + payload[i + 5];
        settings.push({ id: id, name: H2_SETTINGS[id] || ('0x' + id.toString(16)), value: value });
      }
      base.settings = settings;
      base.summary = settings.length + ' setting(s)';
    } else if (type === 6 && payload.length === 8) {
      base.ping = bytesToHex(payload);
      base.summary = 'ping ' + base.ping;
    } else if (type === 7 && payload.length >= 8) {
      const last = ((payload[0] & 0x7f) << 24) | (payload[1] << 16) | (payload[2] << 8) | payload[3];
      const code = ((payload[4] << 24) >>> 0) + (payload[5] << 16) + (payload[6] << 8) + payload[7];
      base.goaway = { lastStreamId: last, errorCode: code, error: H2_ERRORS[code] || ('0x' + code.toString(16)), debug: payload.length > 8 ? utf8(payload.subarray(8)) : '' };
      base.summary = 'last stream ' + last + ' · ' + base.goaway.error;
    } else if (type === 3 && payload.length >= 4) {
      const code = ((payload[0] << 24) >>> 0) + (payload[1] << 16) + (payload[2] << 8) + payload[3];
      base.rst = { errorCode: code, error: H2_ERRORS[code] || ('0x' + code.toString(16)) };
      base.summary = base.rst.error;
    } else if (type === 8 && payload.length >= 4) {
      const inc = ((payload[0] & 0x7f) << 24) | (payload[1] << 16) | (payload[2] << 8) | payload[3];
      base.windowUpdate = inc;
      base.summary = 'increment ' + inc;
    } else if (type === 2 && payload.length >= 5) {
      const dep = ((payload[0] & 0x7f) << 24) | (payload[1] << 16) | (payload[2] << 8) | payload[3];
      base.priority = { exclusive: !!(payload[0] & 0x80), dependsOn: dep, weight: payload[4] + 1 };
      base.summary = 'depends on ' + dep + ' · weight ' + base.priority.weight;
    } else if (type === 0) {
      base.summary = payload.length + ' byte(s)' + (isPrintable(payload) ? ': ' + utf8(payload) : '');
      base.preview = hexPreview(payload);
    } else if (type === 1 || type === 5 || type === 9) {
      base.summary = 'HPACK block (' + payload.length + ' bytes)';
      base.preview = hexPreview(payload);
    } else {
      base.summary = payload.length + ' byte(s)';
      base.preview = hexPreview(payload);
    }
    return base;
  }

  function parseHttp2(bytes) {
    const frames = [];
    const issues = [];
    let off = 0;
    if (bytes.length >= H2_PREFACE.length) {
      let preface = true;
      for (let i = 0; i < H2_PREFACE.length; i++) {
        if (bytes[i] !== H2_PREFACE.charCodeAt(i)) { preface = false; break; }
      }
      if (preface) off = H2_PREFACE.length;
    }
    while (off + 9 <= bytes.length) {
      const length = (bytes[off] << 16) | (bytes[off + 1] << 8) | bytes[off + 2];
      const type = bytes[off + 3];
      const flags = bytes[off + 4];
      const streamId = ((bytes[off + 5] & 0x7f) << 24) | (bytes[off + 6] << 16) | (bytes[off + 7] << 8) | bytes[off + 8];
      const start = off + 9;
      const end = start + length;
      const payload = bytes.subarray(start, Math.min(end, bytes.length));
      if (end > bytes.length) issues.push('Frame at offset ' + off + ' is truncated (declared ' + length + ' bytes).');
      frames.push(parseH2Frame(type, flags, streamId, payload));
      off = end;
    }
    if (off < bytes.length) issues.push((bytes.length - off) + ' trailing byte(s) after last frame.');
    if (!frames.length && !issues.length) issues.push('No HTTP/2 frames found.');
    return { frames: frames, issues: issues, protocol: 'HTTP/2' };
  }

  function parseHttp3(bytes) {
    const frames = [];
    const issues = [];
    let off = 0;
    while (off < bytes.length) {
      let type;
      let length;
      try {
        type = readVarint(bytes, off);
        length = readVarint(bytes, type.next);
      } catch (e) {
        issues.push(e.message + ' at offset ' + off + '.');
        break;
      }
      const start = length.next;
      const end = start + length.value;
      const payload = bytes.subarray(start, Math.min(end, bytes.length));
      if (end > bytes.length) issues.push('Frame at offset ' + off + ' is truncated.');
      const frame = {
        type: type.value,
        typeName: H3_TYPES[type.value] || ('UNKNOWN(0x' + type.value.toString(16) + ')'),
        length: length.value
      };
      if (type.value === 0x3) {
        const settings = [];
        let p = 0;
        try {
          while (p < payload.length) {
            const id = readVarint(payload, p);
            const val = readVarint(payload, id.next);
            settings.push({ id: id.value, name: H3_SETTINGS[id.value] || ('0x' + id.value.toString(16)), value: val.value });
            p = val.next;
          }
        } catch (e) { issues.push('SETTINGS parse error: ' + e.message); }
        frame.settings = settings;
        frame.summary = settings.length + ' setting(s)';
      } else if (type.value === 0x5) {
        try { frame.goaway = readVarint(payload, 0).value; frame.summary = 'stream id ' + frame.goaway; }
        catch (e) { frame.summary = 'GOAWAY (unparsed)'; }
      } else if (type.value === 0x0) {
        frame.summary = payload.length + ' byte(s)' + (isPrintable(payload) ? ': ' + utf8(payload) : '');
        frame.preview = hexPreview(payload);
      } else if (type.value === 0x1) {
        frame.summary = 'QPACK block (' + payload.length + ' bytes)';
        frame.preview = hexPreview(payload);
      } else {
        frame.summary = payload.length + ' byte(s)';
        frame.preview = hexPreview(payload);
      }
      frames.push(frame);
      off = end;
      if (end > bytes.length) break;
    }
    if (!frames.length && !issues.length) issues.push('No HTTP/3 frames found.');
    return { frames: frames, issues: issues, protocol: 'HTTP/3' };
  }

  function parseWebSocket(bytes) {
    const frames = [];
    const issues = [];
    let off = 0;
    while (off + 2 <= bytes.length) {
      const b0 = bytes[off++];
      const b1 = bytes[off++];
      const fin = !!(b0 & 0x80);
      const rsv = (b0 >> 4) & 0x7;
      const opcode = b0 & 0xf;
      const masked = !!(b1 & 0x80);
      let length = b1 & 0x7f;
      if (length === 126) {
        if (off + 2 > bytes.length) { issues.push('Truncated 16-bit length.'); break; }
        length = (bytes[off] << 8) | bytes[off + 1];
        off += 2;
      } else if (length === 127) {
        if (off + 8 > bytes.length) { issues.push('Truncated 64-bit length.'); break; }
        length = 0;
        for (let i = 0; i < 8; i++) length = length * 256 + bytes[off + i];
        off += 8;
      }
      let mask = null;
      if (masked) {
        if (off + 4 > bytes.length) { issues.push('Truncated masking key.'); break; }
        mask = bytes.subarray(off, off + 4);
        off += 4;
      }
      const available = Math.min(length, bytes.length - off);
      let payload = bytes.subarray(off, off + available);
      if (mask) {
        const un = new Uint8Array(payload.length);
        for (let i = 0; i < payload.length; i++) un[i] = payload[i] ^ mask[i % 4];
        payload = un;
      }
      if (available < length) issues.push('Frame payload truncated (' + available + '/' + length + ' bytes).');
      off += available;

      const frame = {
        fin: fin, rsv: rsv, opcode: opcode, opcodeName: WS_OPCODES[opcode] || ('0x' + opcode.toString(16)),
        masked: masked, length: length, preview: hexPreview(payload)
      };
      if (opcode === 1) {
        frame.text = utf8(payload);
        frame.summary = 'text (' + length + ' bytes): ' + frame.text.slice(0, 200);
      } else if (opcode === 2) {
        frame.summary = 'binary (' + length + ' bytes)';
      } else if (opcode === 8) {
        if (payload.length >= 2) {
          frame.closeCode = (payload[0] << 8) | payload[1];
          frame.closeReason = utf8(payload.subarray(2));
          frame.summary = 'close ' + frame.closeCode + (frame.closeReason ? ' "' + frame.closeReason + '"' : '');
        } else {
          frame.summary = 'close (no code)';
        }
      } else if (opcode === 9 || opcode === 10) {
        frame.summary = (opcode === 9 ? 'ping' : 'pong') + ' (' + length + ' bytes)';
        if (isPrintable(payload) && length) frame.text = utf8(payload);
      } else if (opcode === 0) {
        frame.summary = 'continuation (' + length + ' bytes)';
      } else {
        frame.summary = 'opcode 0x' + opcode.toString(16) + ' (' + length + ' bytes)';
      }
      frames.push(frame);
    }
    if (off < bytes.length) issues.push((bytes.length - off) + ' trailing byte(s).');
    if (!frames.length && !issues.length) issues.push('No WebSocket frames found.');
    return { frames: frames, issues: issues, protocol: 'WebSocket' };
  }

  function parse(mode, input, format) {
    const bytes = toBytes(input, format);
    if (!bytes.length) throw new Error('No input bytes');
    if (mode === 'http2') return parseHttp2(bytes);
    if (mode === 'http3') return parseHttp3(bytes);
    if (mode === 'websocket') return parseWebSocket(bytes);
    throw new Error('Unknown protocol mode: ' + mode);
  }

  const api = {
    toBytes: toBytes,
    bytesToHex: bytesToHex,
    readVarint: readVarint,
    parse: parse,
    parseHttp2: parseHttp2,
    parseHttp3: parseHttp3,
    parseWebSocket: parseWebSocket,
    H2_TYPES: H2_TYPES,
    H2_SETTINGS: H2_SETTINGS,
    H2_ERRORS: H2_ERRORS,
    H3_TYPES: H3_TYPES,
    WS_OPCODES: WS_OPCODES,
    H2_PREFACE: H2_PREFACE
  };
  global.ProtocolEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
