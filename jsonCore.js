const JSONCore = (() => {
    function getType(value) {
        if (value === null) return 'null';
        if (Array.isArray(value)) return 'array';
        return typeof value;
    }

    function escapeToken(token) {
        return String(token).replace(/~/g, '~0').replace(/\//g, '~1');
    }

    function pointerFor(tokens) {
        if (!tokens.length) return '';
        return '/' + tokens.map(escapeToken).join('/');
    }

    function parsePointer(pointer) {
        if (pointer === '' || pointer === '#' || pointer === '#/') return [];
        let text = String(pointer);
        if (text.charAt(0) === '#') {
            try {
                text = decodeURIComponent(text.slice(1));
            } catch (err) {
                return { error: 'Invalid URI fragment' };
            }
        }
        if (text === '') return [];
        if (text.charAt(0) !== '/') return { error: 'Pointer must start with "/"' };
        return text.slice(1).split('/').map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'));
    }

    function resolvePointer(root, pointer) {
        const tokens = parsePointer(pointer);
        if (tokens.error) return { found: false, error: tokens.error };
        let current = root;
        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i];
            if (Array.isArray(current)) {
                if (!/^(0|[1-9][0-9]*)$/.test(token)) {
                    return { found: false, error: 'Invalid array index "' + token + '"' };
                }
                const index = Number(token);
                if (index >= current.length) {
                    return { found: false, error: 'Index ' + index + ' out of range' };
                }
                current = current[index];
            } else if (current !== null && typeof current === 'object') {
                if (!Object.prototype.hasOwnProperty.call(current, token)) {
                    return { found: false, error: 'Missing key "' + token + '"' };
                }
                current = current[token];
            } else {
                return { found: false, error: 'Cannot traverse ' + getType(current) + ' at "' + token + '"' };
            }
        }
        return { found: true, value: current, tokens: tokens };
    }

    function parseWithDuplicates(text) {
        let i = 0;
        const duplicates = [];
        const source = String(text);

        function fail(message) {
            throw new Error(message + ' at position ' + i);
        }

        function ws() {
            while (i < source.length && /\s/.test(source.charAt(i))) i++;
        }

        function readString() {
            if (source.charAt(i) !== '"') fail('Expected string');
            const start = i;
            i++;
            while (i < source.length) {
                const ch = source.charAt(i);
                if (ch === '\\') { i += 2; continue; }
                if (ch === '"') { i++; return JSON.parse(source.slice(start, i)); }
                i++;
            }
            fail('Unterminated string');
        }

        function readNumber() {
            const match = source.slice(i).match(/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/);
            if (!match) fail('Invalid number');
            i += match[0].length;
            return Number(match[0]);
        }

        function readValue(path) {
            ws();
            const ch = source.charAt(i);
            if (ch === '{') return readObject(path);
            if (ch === '[') return readArray(path);
            if (ch === '"') return readString();
            if (source.startsWith('true', i)) { i += 4; return true; }
            if (source.startsWith('false', i)) { i += 5; return false; }
            if (source.startsWith('null', i)) { i += 4; return null; }
            if (ch === '-' || (ch >= '0' && ch <= '9')) return readNumber();
            fail('Unexpected character ' + JSON.stringify(ch));
        }

        function readObject(path) {
            i++;
            ws();
            const obj = {};
            if (source.charAt(i) === '}') { i++; return obj; }
            while (true) {
                ws();
                const key = readString();
                ws();
                if (source.charAt(i) !== ':') fail('Expected ":"');
                i++;
                const childPath = path.concat(key);
                const value = readValue(childPath);
                if (Object.prototype.hasOwnProperty.call(obj, key)) {
                    duplicates.push({
                        path: pointerFor(childPath),
                        key: key,
                        previous: obj[key],
                        value: value
                    });
                }
                obj[key] = value;
                ws();
                if (source.charAt(i) === ',') { i++; continue; }
                if (source.charAt(i) === '}') { i++; break; }
                fail('Expected "," or "}"');
            }
            return obj;
        }

        function readArray(path) {
            i++;
            ws();
            const arr = [];
            if (source.charAt(i) === ']') { i++; return arr; }
            while (true) {
                arr.push(readValue(path.concat(arr.length)));
                ws();
                if (source.charAt(i) === ',') { i++; continue; }
                if (source.charAt(i) === ']') { i++; break; }
                fail('Expected "," or "]"');
            }
            return arr;
        }

        try {
            const value = readValue([]);
            ws();
            if (i !== source.length) fail('Unexpected trailing content');
            return { value: value, duplicates: duplicates };
        } catch (err) {
            return { error: err.message, duplicates: duplicates };
        }
    }

    function semanticEqual(a, b) {
        if (a === b) return true;
        if (typeof a === 'number' && typeof b === 'number') {
            return a === b || (isNaN(a) && isNaN(b));
        }
        const ta = getType(a);
        const tb = getType(b);
        if (ta !== tb) return false;
        if (ta === 'array') {
            if (a.length !== b.length) return false;
            for (let i = 0; i < a.length; i++) {
                if (!semanticEqual(a[i], b[i])) return false;
            }
            return true;
        }
        if (ta === 'object') {
            const ka = Object.keys(a).sort();
            const kb = Object.keys(b).sort();
            if (ka.length !== kb.length) return false;
            for (let i = 0; i < ka.length; i++) {
                if (ka[i] !== kb[i]) return false;
                if (!semanticEqual(a[ka[i]], b[kb[i]])) return false;
            }
            return true;
        }
        return false;
    }

    function diffStructural(a, b, path, out) {
        path = path || '';
        out = out || [];
        const ta = getType(a);
        const tb = getType(b);
        if (ta !== tb) {
            out.push({ path: path || '/', kind: 'type', left: ta, right: tb });
            return out;
        }
        if (ta === 'object') {
            const keys = Object.keys(a).concat(Object.keys(b).filter((k) => !(k in a)));
            keys.forEach((key) => {
                const child = (path || '') + '/' + escapeToken(key);
                if (!(key in a)) out.push({ path: child, kind: 'added', left: undefined, right: getType(b[key]) });
                else if (!(key in b)) out.push({ path: child, kind: 'removed', left: getType(a[key]), right: undefined });
                else diffStructural(a[key], b[key], child, out);
            });
        } else if (ta === 'array') {
            if (a.length !== b.length) {
                out.push({ path: path || '/', kind: 'length', left: a.length, right: b.length });
            }
            const n = Math.min(a.length, b.length);
            for (let i = 0; i < n; i++) {
                diffStructural(a[i], b[i], (path || '') + '/' + i, out);
            }
        }
        return out;
    }

    function diffSemantic(a, b, path, out) {
        path = path || '';
        out = out || [];
        const ta = getType(a);
        const tb = getType(b);
        if (ta !== tb) {
            out.push({ path: path || '/', kind: 'type', left: ta, right: tb });
            return out;
        }
        if (ta === 'object') {
            const keys = Object.keys(a).concat(Object.keys(b).filter((k) => !(k in a)));
            keys.forEach((key) => {
                const child = (path || '') + '/' + escapeToken(key);
                if (!(key in a)) out.push({ path: child, kind: 'added', left: undefined, right: b[key] });
                else if (!(key in b)) out.push({ path: child, kind: 'removed', left: a[key], right: undefined });
                else diffSemantic(a[key], b[key], child, out);
            });
        } else if (ta === 'array') {
            if (a.length !== b.length) {
                out.push({ path: path || '/', kind: 'length', left: a.length, right: b.length });
            }
            const n = Math.min(a.length, b.length);
            for (let i = 0; i < n; i++) {
                diffSemantic(a[i], b[i], (path || '') + '/' + i, out);
            }
        } else if (!semanticEqual(a, b)) {
            out.push({ path: path || '/', kind: 'value', left: a, right: b });
        }
        return out;
    }

    function generateJsonPatch(a, b) {
        const ops = [];
        function walk(left, right, path) {
            if (semanticEqual(left, right)) return;
            const tl = getType(left);
            const tr = getType(right);
            if (tl !== tr) { ops.push({ op: 'replace', path: path, value: right }); return; }
            if (tl === 'object') {
                Object.keys(left).forEach((key) => {
                    if (!(key in right)) ops.push({ op: 'remove', path: path + '/' + escapeToken(key) });
                });
                Object.keys(right).forEach((key) => {
                    const child = path + '/' + escapeToken(key);
                    if (!(key in left)) ops.push({ op: 'add', path: child, value: right[key] });
                    else walk(left[key], right[key], child);
                });
            } else {
                ops.push({ op: 'replace', path: path, value: right });
            }
        }
        walk(a, b, '');
        return ops;
    }

    function generateMergePatch(target, source) {
        if (getType(target) !== 'object' || getType(source) !== 'object') {
            return semanticEqual(target, source) ? {} : source;
        }
        const patch = {};
        Object.keys(source).forEach((key) => {
            if (!(key in target)) patch[key] = source[key];
            else {
                const sub = generateMergePatch(target[key], source[key]);
                const noop = getType(sub) === 'object' && Object.keys(sub).length === 0 &&
                    semanticEqual(target[key], source[key]);
                if (!noop) patch[key] = sub;
            }
        });
        Object.keys(target).forEach((key) => {
            if (!(key in source)) patch[key] = null;
        });
        return patch;
    }

    function applyMergePatch(target, patch) {
        if (getType(patch) !== 'object' || patch === null || Array.isArray(patch)) {
            return patch === undefined ? null : patch;
        }
        const base = (getType(target) === 'object' && target !== null && !Array.isArray(target)) ? target : {};
        const result = Object.assign({}, base);
        Object.keys(patch).forEach((key) => {
            const value = patch[key];
            if (value === null) {
                delete result[key];
            } else {
                result[key] = applyMergePatch(
                    Object.prototype.hasOwnProperty.call(base, key) ? base[key] : undefined,
                    value
                );
            }
        });
        return result;
    }

    function flattenLeaves(value, basePath, out) {
        const path = basePath || '';
        const rows = out || [];
        const t = getType(value);
        if (t === 'object') {
            const keys = Object.keys(value);
            if (!keys.length) rows.push({ path: path || '/', type: 'object', value: value });
            else keys.forEach((k) => flattenLeaves(value[k], path + '/' + escapeToken(k), rows));
        } else if (t === 'array') {
            if (!value.length) rows.push({ path: path || '/', type: 'array', value: value });
            else value.forEach((v, i) => flattenLeaves(v, path + '/' + i, rows));
        } else {
            rows.push({ path: path || '/', type: t, value: value });
        }
        return rows;
    }

    function parseJson(text) {
        try {
            return { value: JSON.parse(String(text)) };
        } catch (err) {
            return { error: err.message };
        }
    }

    function clip(value, max) {
        const maxLen = max || 120;
        const text = typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value);
        if (text === undefined) return String(value);
        return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
    }

    return {
        getType: getType,
        escapeToken: escapeToken,
        pointerFor: pointerFor,
        parsePointer: parsePointer,
        resolvePointer: resolvePointer,
        parseWithDuplicates: parseWithDuplicates,
        semanticEqual: semanticEqual,
        diffStructural: diffStructural,
        diffSemantic: diffSemantic,
        generateJsonPatch: generateJsonPatch,
        generateMergePatch: generateMergePatch,
        applyMergePatch: applyMergePatch,
        flattenLeaves: flattenLeaves,
        parseJson: parseJson,
        clip: clip
    };
})();
