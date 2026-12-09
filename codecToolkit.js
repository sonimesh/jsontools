document.addEventListener('DOMContentLoaded', () => {
    const modeSel = document.getElementById('codec-mode');
    const dirSel = document.getElementById('codec-direction');
    const input = document.getElementById('codec-input');
    const runBtn = document.getElementById('btn-codec-run');
    const clearBtn = document.getElementById('btn-codec-clear');
    const copyBtn = document.getElementById('btn-codec-copy');
    const output = document.getElementById('codec-output');
    const statusEl = document.getElementById('codec-status');
    const hintEl = document.getElementById('codec-hint');
    if (!input || !output) return;

    const PAIRS = {
        base64: ['Base64', 'text', 'Base64'],
        base32: ['Base32', 'text', 'Base32'],
        url: ['URL (percent)', 'text', 'percent-encoded'],
        html: ['HTML entities', 'text', 'entities'],
        unicode: ['Unicode escapes', 'text', '\\u escapes'],
        ascii: ['ASCII codes', 'text', 'code points'],
        hex: ['Hex (UTF-8 bytes)', 'text', 'hex'],
        binary: ['Binary (UTF-8 bytes)', 'text', 'binary'],
        decimal: ['Decimal bytes', 'text', 'byte values'],
        utf16: ['UTF-16 (code units)', 'text', 'UTF-16 hex'],
        utf8: ['UTF-8 inspector', 'text', 'byte table'],
        numberbase: ['Number base', 'decimal', 'hex']
    };

    const ENC = {
        base64: CodecEngine.encodeBase64, base32: CodecEngine.encodeBase32,
        url: CodecEngine.encodeUrl, html: CodecEngine.encodeHtml, unicode: CodecEngine.encodeUnicode,
        ascii: CodecEngine.encodeAscii, hex: CodecEngine.encodeHex, binary: CodecEngine.encodeBinary,
        decimal: CodecEngine.encodeDecimalBytes, utf16: CodecEngine.encodeUtf16, numberbase: CodecEngine.decToHex
    };
    const DEC = {
        base64: CodecEngine.decodeBase64, base32: CodecEngine.decodeBase32,
        url: CodecEngine.decodeUrl, html: CodecEngine.decodeHtml, unicode: CodecEngine.decodeUnicode,
        ascii: CodecEngine.decodeAscii, hex: CodecEngine.decodeHex, binary: CodecEngine.decodeBinary,
        decimal: CodecEngine.decodeDecimalBytes, utf16: CodecEngine.decodeUtf16, numberbase: CodecEngine.hexToDec
    };

    function setStatus(message, type) {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function utf8Table(str) {
        const rows = CodecEngine.inspectUtf8(str);
        if (!rows.length) return '';
        const lines = ['char  codepoint   bytes(hex)      bytes(dec)   len'];
        rows.forEach((r) => {
            const ch = r.ch === '\n' ? '\\n' : r.ch === '\t' ? '\\t' : r.ch === ' ' ? '(space)' : r.ch;
            lines.push(ch.padEnd(6) + r.cp.padEnd(12) + r.hex.padEnd(16) + r.dec.padEnd(13) + r.count);
        });
        return lines.join('\n');
    }

    function updateHint() {
        if (!hintEl || !modeSel) return;
        const pair = PAIRS[modeSel.value] || PAIRS.base64;
        const dir = dirSel && dirSel.value === 'decode' ? 'decode' : 'encode';
        if (modeSel.value === 'utf8') {
            hintEl.textContent = dir === 'encode' ? 'Text → UTF-8 byte table' : 'Hex bytes → text';
        } else if (modeSel.value === 'numberbase') {
            hintEl.textContent = dir === 'encode' ? 'Decimal → hex' : 'Hex → decimal';
        } else {
            hintEl.textContent = dir === 'encode' ? pair[1] + ' → ' + pair[2] : pair[2] + ' → ' + pair[1];
        }
    }

    function run() {
        const mode = modeSel ? modeSel.value : 'base64';
        const dir = dirSel && dirSel.value === 'decode' ? 'decode' : 'encode';
        const text = input.value;
        try {
            let result;
            if (mode === 'utf8') {
                result = dir === 'encode' ? utf8Table(text) : CodecEngine.decodeHex(text);
            } else {
                result = dir === 'encode' ? ENC[mode](text) : DEC[mode](text);
            }
            output.value = result;
            setStatus(result ? 'OK' : 'Empty result', result ? 'valid' : '');
        } catch (e) {
            output.value = '';
            setStatus(e.message, 'invalid');
        }
    }

    if (runBtn) runBtn.addEventListener('click', run);
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; output.value = ''; setStatus('Awaiting input', ''); input.focus(); });
    if (copyBtn) copyBtn.addEventListener('click', () => UIUtils.copyToClipboard(output.value, copyBtn));
    if (modeSel) modeSel.addEventListener('change', () => { updateHint(); run(); });
    if (dirSel) dirSel.addEventListener('change', () => { updateHint(); run(); });
    input.addEventListener('input', run);
    updateHint();
    run();
});
