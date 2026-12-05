document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('moji-input');
    const output = document.getElementById('moji-output');
    const statusEl = document.getElementById('moji-status');
    const repairBtn = document.getElementById('btn-moji-repair');
    const copyBtn = document.getElementById('btn-moji-copy');
    const clearBtn = document.getElementById('btn-moji-clear');
    if (!input || !output || !statusEl || !repairBtn) return;

    const Decoder = (typeof TextDecoder !== 'undefined') ? TextDecoder
        : (typeof window !== 'undefined' ? window.TextDecoder : null);

    const CP1252 = {
        0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
        0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
        0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
        0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
        0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
        0x017E: 0x9E, 0x0178: 0x9F
    };

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function toBytes(text) {
        const bytes = [];
        for (const ch of text) {
            const cp = ch.codePointAt(0);
            if (cp < 0x100) bytes.push(cp);
            else if (CP1252[cp] !== undefined) bytes.push(CP1252[cp]);
            else return null;
        }
        return Uint8Array.from(bytes);
    }

    function tryDecode(text) {
        if (!Decoder) return null;
        const bytes = toBytes(text);
        if (!bytes) return null;
        try {
            return new Decoder('utf-8', { fatal: true }).decode(bytes);
        } catch (err) {
            return null;
        }
    }

    function repair() {
        const original = input.value;
        if (!original) {
            output.textContent = '';
            setStatus('Awaiting Input', '');
            return;
        }

        let current = original;
        let passes = 0;
        for (let i = 0; i < 3; i++) {
            const next = tryDecode(current);
            if (next === null || next === current) break;
            current = next;
            passes++;
        }

        output.textContent = current;

        if (current === original) {
            setStatus('No repairable mojibake', 'valid');
        } else {
            setStatus('Repaired · ' + passes + ' pass' + (passes === 1 ? '' : 'es'), 'repaired');
        }
    }

    repairBtn.addEventListener('click', repair);

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            if (output.textContent) UIUtils.copyToClipboard(output.textContent, copyBtn);
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            output.textContent = '';
            setStatus('Awaiting Input', '');
            input.focus();
        });
    }

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            repair();
        }
    });
});
