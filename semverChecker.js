document.addEventListener('DOMContentLoaded', () => {
    const versionInput = document.getElementById('semver-version');
    const rangeInput = document.getElementById('semver-range');
    const output = document.getElementById('semver-output');
    const statusEl = document.getElementById('semver-status');
    const checkBtn = document.getElementById('btn-semver-check');
    const clearBtn = document.getElementById('btn-semver-clear');
    if (!versionInput || !rangeInput || !output || !statusEl || !checkBtn) return;

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function parseVersion(value) {
        const match = String(value).trim().match(
            /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/
        );
        if (!match) return null;
        return {
            major: parseInt(match[1], 10),
            minor: parseInt(match[2], 10),
            patch: parseInt(match[3], 10),
            pre: match[4] ? match[4].split('.') : [],
            build: match[5] || ''
        };
    }

    function compareIdentifiers(a, b) {
        const aNum = /^\d+$/.test(a);
        const bNum = /^\d+$/.test(b);
        if (aNum && bNum) {
            const x = parseInt(a, 10);
            const y = parseInt(b, 10);
            return x < y ? -1 : (x > y ? 1 : 0);
        }
        if (aNum) return -1;
        if (bNum) return 1;
        return a < b ? -1 : (a > b ? 1 : 0);
    }

    function compareVersions(a, b) {
        if (a.major !== b.major) return a.major < b.major ? -1 : 1;
        if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
        if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
        if (a.pre.length === 0 && b.pre.length === 0) return 0;
        if (a.pre.length === 0) return 1;
        if (b.pre.length === 0) return -1;
        const length = Math.max(a.pre.length, b.pre.length);
        for (let i = 0; i < length; i++) {
            if (a.pre[i] === undefined) return -1;
            if (b.pre[i] === undefined) return 1;
            const result = compareIdentifiers(a.pre[i], b.pre[i]);
            if (result !== 0) return result;
        }
        return 0;
    }

    function partialBounds(text) {
        const parts = text.replace(/^v/, '').split('.');
        const numbers = parts.map((part) => (/^\d+$/.test(part) ? parseInt(part, 10) : null));
        return numbers;
    }

    function parseToken(token) {
        if (token === '*' || token === 'x' || token === 'X') return { op: 'any' };

        const match = token.match(/^(\^|~|>=|<=|>|<|=)?\s*(.+)$/);
        if (!match) return null;
        const op = match[1] || '=';
        let rest = match[2].replace(/^v/, '');

        if (rest === '*' || rest === 'x' || rest === 'X') return { op: 'any' };

        const numbers = partialBounds(rest);
        const hasWildcard = numbers.some((n) => n === null);
        const partial = rest.split('.').length < 3;
        const partialShape = /^[0-9xX*]+(\.[0-9xX*]+)*$/.test(rest);

        if (partialShape && (hasWildcard || partial)) {
            if (op === '^' || op === '~' || op === '=') {
                const major = numbers[0] == null ? 0 : numbers[0];
                const minor = numbers[1] == null ? 0 : numbers[1];
                const patch = numbers[2] == null ? 0 : numbers[2];
                if (numbers[0] == null) return { op: 'any' };

                let lower = major + '.' + minor + '.' + patch;
                let upper;
                if (op === '^') {
                    if (major > 0) upper = (major + 1) + '.0.0';
                    else if (numbers[1] != null && minor > 0) upper = '0.' + (minor + 1) + '.0';
                    else upper = '0.0.' + (patch + 1);
                } else if (op === '~') {
                    if (numbers[1] == null) upper = (major + 1) + '.0.0';
                    else upper = major + '.' + (minor + 1) + '.0';
                } else {
                    if (numbers[1] == null) upper = (major + 1) + '.0.0';
                    else if (numbers[2] == null) upper = major + '.' + (minor + 1) + '.0';
                    else return { op: '=', ver: lower };
                }
                return { op: 'range', lower: lower, upper: upper };
            }
            rest = [0, 1, 2].map((i) => (numbers[i] == null ? 0 : numbers[i])).join('.');
        }

        if (op === '^' || op === '~') {
            const version = parseVersion(rest);
            if (!version) return null;
            let upper;
            if (op === '^') {
                if (version.major > 0) upper = (version.major + 1) + '.0.0';
                else if (version.minor > 0) upper = '0.' + (version.minor + 1) + '.0';
                else upper = '0.0.' + (version.patch + 1);
            } else {
                upper = version.major + '.' + (version.minor + 1) + '.0';
            }
            return { op: 'range', lower: rest, upper: upper };
        }

        const version = parseVersion(rest);
        if (!version) return null;
        return { op: op, ver: rest };
    }

    function parseSet(set) {
        const hyphen = set.trim().match(/^(\S+)\s+-\s+(\S+)$/);
        if (hyphen) {
            const startVersion = parseVersion(hyphen[1]);
            const endVersion = parseVersion(hyphen[2]);
            if (!startVersion || !endVersion) return null;
            return [{ op: 'rangeInclusive', lower: hyphen[1], upper: hyphen[2] }];
        }

        const tokens = set.trim().split(/\s+/).filter(Boolean);
        if (tokens.length === 0) return null;
        const comparators = [];
        for (const token of tokens) {
            const comparator = parseToken(token);
            if (!comparator) return null;
            comparators.push(comparator);
        }
        return comparators;
    }

    function satisfiesComparator(version, comparator) {
        if (comparator.op === 'any') return true;
        if (comparator.op === 'range' || comparator.op === 'rangeInclusive') {
            const lower = parseVersion(comparator.lower);
            const upper = parseVersion(comparator.upper);
            if (!lower || !upper) return false;
            const aboveLower = compareVersions(version, lower) >= 0;
            const belowUpper = comparator.op === 'range'
                ? compareVersions(version, upper) < 0
                : compareVersions(version, upper) <= 0;
            return aboveLower && belowUpper;
        }
        const target = parseVersion(comparator.ver);
        if (!target) return false;
        const cmp = compareVersions(version, target);
        if (comparator.op === '=') return cmp === 0;
        if (comparator.op === '>') return cmp > 0;
        if (comparator.op === '>=') return cmp >= 0;
        if (comparator.op === '<') return cmp < 0;
        if (comparator.op === '<=') return cmp <= 0;
        return false;
    }

    function satisfies(version, range) {
        const sets = range.split('||');
        for (const set of sets) {
            const comparators = parseSet(set);
            if (!comparators) return null;
            if (comparators.every((comp) => satisfiesComparator(version, comp))) return true;
        }
        return false;
    }

    function check() {
        const version = parseVersion(versionInput.value);
        if (!version) {
            output.innerHTML = '<p class="table-empty">Enter a valid semantic version, e.g. 1.4.2.</p>';
            setStatus('Invalid version', 'invalid');
            return;
        }

        const rangeText = rangeInput.value.trim();
        if (!rangeText) {
            output.innerHTML = '<p class="table-empty">Enter a version range, e.g. ^1.2.0.</p>';
            setStatus('Invalid range', 'invalid');
            return;
        }

        const result = satisfies(version, rangeText);
        if (result === null) {
            output.innerHTML = '<p class="table-empty">Could not parse the version range.</p>';
            setStatus('Invalid range', 'invalid');
            return;
        }

        const normalized = version.major + '.' + version.minor + '.' + version.patch +
            (version.pre.length ? '-' + version.pre.join('.') : '');

        let html = '<div class="result-list">';
        html += '<div class="result-item ' + (result ? 'is-ok' : 'is-error') + '">' +
            '<div class="result-title">' + (result ? 'Satisfied' : 'Not satisfied') + '</div>' +
            '<div class="result-detail mono">' + escapeHtml(normalized) + ' ' +
            (result ? 'matches' : 'does not match') + ' ' + escapeHtml(rangeText) + '</div></div>';
        html += '<div class="result-item"><div class="result-title">Prerelease</div>' +
            '<div class="result-detail">' + (version.pre.length
                ? escapeHtml(version.pre.join('.'))
                : 'none') + '</div></div>';
        html += '</div>';

        output.innerHTML = html;
        setStatus(result ? 'Satisfied' : 'Not satisfied', result ? 'valid' : 'invalid');
    }

    checkBtn.addEventListener('click', check);

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            versionInput.value = '';
            rangeInput.value = '';
            output.innerHTML = '<p class="table-empty">Check a version against a range.</p>';
            setStatus('Awaiting Input', '');
            versionInput.focus();
        });
    }

    [versionInput, rangeInput].forEach((el) => {
        el.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                check();
            }
        });
    });
});
