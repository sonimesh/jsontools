document.addEventListener('DOMContentLoaded', () => {
    const lengthInput = document.getElementById('pw-length');
    const countInput = document.getElementById('pw-count');
    const lowerCb = document.getElementById('pw-lower');
    const upperCb = document.getElementById('pw-upper');
    const digitsCb = document.getElementById('pw-digits');
    const symbolsCb = document.getElementById('pw-symbols');
    const ambiguousCb = document.getElementById('pw-exclude-ambiguous');
    const genBtn = document.getElementById('btn-pw-generate');
    const clearBtn = document.getElementById('btn-pw-clear');
    const output = document.getElementById('pw-output');
    const statusEl = document.getElementById('pw-status');
    const testInput = document.getElementById('pw-test');
    const strengthEl = document.getElementById('pw-strength');
    const strengthStatus = document.getElementById('pw-strength-status');
    if (!output) return;

    const SETS = {
        lower: 'abcdefghijklmnopqrstuvwxyz',
        upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        digits: '0123456789',
        symbols: '!@#$%^&*()-_=+[]{};:,.<>?/'
    };
    const AMBIGUOUS = /[Il1O0o|`'"]/g;

    function setStatus(el, message, type) {
        if (!el) return;
        el.textContent = message;
        el.className = 'status-badge' + (type ? ' status-' + type : '');
    }

    function randInt(max) {
        if (max <= 0) return 0;
        const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
        if (!c) return Math.floor(Math.random() * max);
        const limit = Math.floor(0x100000000 / max) * max;
        const buf = new Uint32Array(1);
        let x;
        do { c.getRandomValues(buf); x = buf[0]; } while (x >= limit);
        return x % max;
    }

    function alphabet() {
        let a = '';
        if (!lowerCb || lowerCb.checked) a += SETS.lower;
        if (upperCb && upperCb.checked) a += SETS.upper;
        if (digitsCb && digitsCb.checked) a += SETS.digits;
        if (symbolsCb && symbolsCb.checked) a += SETS.symbols;
        if (!a) a = SETS.lower + SETS.digits;
        if (ambiguousCb && ambiguousCb.checked) a = a.replace(AMBIGUOUS, '');
        return a;
    }

    function generate() {
        const len = Math.max(4, Math.min(128, Number(lengthInput && lengthInput.value) || 16));
        const count = Math.max(1, Math.min(50, Number(countInput && countInput.value) || 3));
        const a = alphabet();
        if (!a.length) { output.innerHTML = '<p class="table-empty">Select at least one character set.</p>'; return; }
        const rows = [];
        for (let i = 0; i < count; i++) {
            let pw = '';
            for (let j = 0; j < len; j++) pw += a[randInt(a.length)];
            rows.push('<div class="pw-row"><code class="pw-value">' + UIUtils.escapeHtml(pw) + '</code>' +
                '<button class="btn btn-icon pw-copy" data-pw="' + UIUtils.escapeHtml(pw) + '" title="Copy" aria-label="Copy password">⧉</button></div>');
        }
        output.innerHTML = rows.join('');
        output.querySelectorAll('.pw-copy').forEach((btn) => {
            btn.addEventListener('click', () => UIUtils.copyToClipboard(btn.getAttribute('data-pw'), btn));
        });
        setStatus(statusEl, count + ' passwords · ' + len + ' chars · pool ' + a.length, 'valid');
    }

    function analyze() {
        const pw = testInput ? testInput.value : '';
        if (!strengthEl) return;
        if (!pw) {
            strengthEl.innerHTML = '<span class="muted">Type a password to evaluate.</span>';
            setStatus(strengthStatus, '', '');
            return;
        }
        let pool = 0;
        if (/[a-z]/.test(pw)) pool += 26;
        if (/[A-Z]/.test(pw)) pool += 26;
        if (/[0-9]/.test(pw)) pool += 10;
        if (/[^A-Za-z0-9]/.test(pw)) pool += 32;
        const entropy = pw.length * (pool ? Math.log2(pool) : 0);
        const warnings = [];
        if (pw.length < 8) warnings.push('Shorter than 8 characters.');
        if (/^[a-z]+$/i.test(pw)) warnings.push('Letters only.');
        if (/^[0-9]+$/.test(pw)) warnings.push('Digits only.');
        if (/(.)\1{2,}/.test(pw)) warnings.push('Repeated characters.');
        if (/(012|123|234|345|456|567|678|789|abc|bcd|cde|qwe|wer|asd)/i.test(pw)) warnings.push('Sequential pattern.');
        if (/password|admin|letmein|welcome|qwerty|iloveyou/i.test(pw)) warnings.push('Common word.');
        const years = entropy > 0 ? Math.pow(2, entropy - 1) / 1e10 : 0;
        let label, cls;
        if (entropy >= 80) { label = 'Very strong'; cls = 'valid'; }
        else if (entropy >= 60) { label = 'Strong'; cls = 'valid'; }
        else if (entropy >= 40) { label = 'Fair'; cls = 'repaired'; }
        else { label = 'Weak'; cls = 'invalid'; }
        const timeText = years > 1e6 ? 'centuries' : years > 1 ? Math.round(years) + ' years' : years > 1 / 365 ? Math.round(years * 365) + ' days' : 'instantly';
        strengthEl.innerHTML = '<div class="pw-meter"><span class="pw-meter-fill ' + cls + '" style="width:' + Math.min(100, Math.round((entropy / 100) * 100)) + '%"></span></div>' +
            '<div class="pw-metrics"><span><strong>' + label + '</strong></span><span>~' + Math.round(entropy) + ' bits</span><span>~' + timeText + ' to crack</span></div>' +
            (warnings.length ? '<ul class="cookie-issues">' + warnings.map((w) => '<li class="warn">' + UIUtils.escapeHtml(w) + '</li>').join('') + '</ul>' : '<div class="cookie-ok">No obvious weaknesses.</div>');
        setStatus(strengthStatus, label, cls);
    }

    if (genBtn) genBtn.addEventListener('click', generate);
    if (clearBtn) clearBtn.addEventListener('click', () => {
        output.innerHTML = '';
        if (testInput) testInput.value = '';
        analyze();
        setStatus(statusEl, 'Awaiting generation', '');
    });
    if (testInput) testInput.addEventListener('input', analyze);
    [lengthInput, countInput, lowerCb, upperCb, digitsCb, symbolsCb, ambiguousCb].forEach((el) => { if (el) el.addEventListener('change', generate); });
    generate();
    analyze();
});
