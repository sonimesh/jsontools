document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('zw-input');
    const output = document.getElementById('zw-output');
    const statusEl = document.getElementById('zw-status');
    const removeBtn = document.getElementById('btn-zw-remove');
    const copyBtn = document.getElementById('btn-zw-copy');
    const clearBtn = document.getElementById('btn-zw-clear');
    const zeroCb = document.getElementById('zw-zero-width');
    const bidiCb = document.getElementById('zw-bidi');
    const bomCb = document.getElementById('zw-bom');
    const softCb = document.getElementById('zw-soft-hyphen');
    if (!input || !output || !statusEl || !removeBtn) return;

    const SETS = {
        zero: [
            [0x034F, 0x034F], [0x115F, 0x1160], [0x17B4, 0x17B5], [0x180B, 0x180E],
            [0x200B, 0x200D], [0x2060, 0x2064], [0x3164, 0x3164], [0xFE00, 0xFE0F],
            [0xFFA0, 0xFFA0], [0xFFF9, 0xFFFB], [0x1D173, 0x1D17A], [0xE0000, 0xE007F],
            [0xE0100, 0xE01EF]
        ],
        bidi: [
            [0x061C, 0x061C], [0x200E, 0x200F], [0x202A, 0x202E], [0x2066, 0x206F]
        ],
        bom: [[0xFEFF, 0xFEFF]],
        soft: [[0x00AD, 0x00AD]]
    };

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function activeRanges() {
        const ranges = [];
        if (!zeroCb || zeroCb.checked) ranges.push.apply(ranges, SETS.zero);
        if (!bidiCb || bidiCb.checked) ranges.push.apply(ranges, SETS.bidi);
        if (!bomCb || bomCb.checked) ranges.push.apply(ranges, SETS.bom);
        if (!softCb || softCb.checked) ranges.push.apply(ranges, SETS.soft);
        return ranges;
    }

    function remove() {
        const text = input.value;
        if (!text) {
            output.textContent = '';
            setStatus('Awaiting Input', '');
            return;
        }

        const ranges = activeRanges();
        let removed = 0;
        const result = Array.from(text).filter((ch) => {
            const cp = ch.codePointAt(0);
            const hit = ranges.some((range) => cp >= range[0] && cp <= range[1]);
            if (hit) removed++;
            return !hit;
        }).join('');

        output.textContent = result;
        if (removed === 0) setStatus('Nothing to remove', 'valid');
        else setStatus('Removed ' + removed, 'repaired');
    }

    removeBtn.addEventListener('click', remove);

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

    [zeroCb, bidiCb, bomCb, softCb].forEach((cb) => {
        if (cb) cb.addEventListener('change', () => { if (input.value) remove(); });
    });

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            remove();
        }
    });
});
