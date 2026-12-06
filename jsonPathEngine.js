(function () {
    function JsonPathError(message, position) {
        this.name = 'JsonPathError';
        this.message = message;
        this.position = position;
    }
    JsonPathError.prototype = Object.create(Error.prototype);

    function isIdentStart(ch) {
        return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
    }
    function isIdentPart(ch) {
        return isIdentStart(ch) || (ch >= '0' && ch <= '9');
    }

    function parseJsonPath(input) {
        let i = 0;
        const steps = [];
        const len = input.length;

        function fail(message, position) {
            throw new JsonPathError(message, position);
        }

        function skipSpace() {
            while (i < len && (input[i] === ' ' || input[i] === '\t')) i++;
        }

        function readName() {
            const start = i;
            if (i < len && isIdentStart(input[i])) {
                while (i < len && isIdentPart(input[i])) i++;
                return input.slice(start, i);
            }
            if (input[i] === "'" || input[i] === '"') {
                const quote = input[i++];
                let out = '';
                while (i < len && input[i] !== quote) {
                    if (input[i] === '\\' && i + 1 < len) { out += input[i + 1]; i += 2; continue; }
                    out += input[i++];
                }
                if (i >= len) fail('Unterminated string in path', start);
                i++;
                return out;
            }
            if (input[i] === '[') return readBracketName();
            fail('Expected a name at position ' + i, i);
        }

        function readBracketName() {
            const open = i;
            i++;
            skipSpace();
            const quote = input[i];
            if (quote !== "'" && quote !== '"') fail('Expected a quoted name after [ at position ' + i, i);
            i++;
            let out = '';
            while (i < len && input[i] !== quote) {
                if (input[i] === '\\' && i + 1 < len) { out += input[i + 1]; i += 2; continue; }
                out += input[i++];
            }
            if (i >= len) fail('Unterminated string starting at position ' + open, open);
            i++;
            skipSpace();
            if (input[i] !== ']') fail('Expected ] at position ' + i, i);
            i++;
            return out;
        }

        function readBracketNumber() {
            const start = i;
            let negative = false;
            if (input[i] === '-') { negative = true; i++; }
            const digitsStart = i;
            while (i < len && input[i] >= '0' && input[i] <= '9') i++;
            if (i === digitsStart) fail('Expected a number at position ' + start, start);
            let value = Number(input.slice(digitsStart, i));
            if (negative) value = -value;
            skipSpace();
            if (input[i] !== ']') fail('Expected ] at position ' + i, i);
            i++;
            return value;
        }

        function readFilter() {
            const start = i;
            let depth = 0;
            let quote = null;
            const exprStart = i;
            while (i < len) {
                const ch = input[i];
                if (quote) {
                    if (ch === '\\' && i + 1 < len) { i += 2; continue; }
                    if (ch === quote) quote = null;
                    i++;
                    continue;
                }
                if (ch === "'" || ch === '"') { quote = ch; i++; continue; }
                if (ch === '[' || ch === '(') depth++;
                if (ch === ']' || ch === ')') {
                    if (depth === 0) break;
                    depth--;
                }
                i++;
            }
            if (i >= len) fail('Unterminated filter starting at position ' + start, start);
            const exprText = input.slice(exprStart, i);
            if (input[i] !== ']') fail('Expected ] at position ' + i, i);
            i++;
            return exprText;
        }

        skipSpace();
        if (input[i] === '$') {
            i++;
            steps.push({ type: 'root' });
        }
        skipSpace();

        while (i < len) {
            skipSpace();
            if (i >= len) break;
            const ch = input[i];
            if (ch === '.') {
                if (input[i + 1] === '.') {
                    i += 2;
                    steps.push({ type: 'descend', name: readName() });
                } else {
                    i++;
                    steps.push({ type: 'child', name: readName() });
                }
            } else if (ch === '[') {
                i++;
                skipSpace();
                if (input[i] === '*') {
                    i++;
                    if (input[i] !== ']') fail('Expected ] at position ' + i, i);
                    i++;
                    steps.push({ type: 'wildcard' });
                } else if (input[i] === '?') {
                    i++;
                    const exprText = readFilter();
                    steps.push({ type: 'filter', expr: exprText });
                } else if (input[i] === "'" || input[i] === '"') {
                    steps.push({ type: 'child', name: readBracketName() });
                } else {
                    const value = readBracketNumber();
                    if (input[i] === ':') fail('Array slices are not supported', i);
                    steps.push({ type: 'index', index: value });
                }
            } else if (isIdentStart(ch)) {
                steps.push({ type: 'child', name: readName() });
            } else {
                fail('Unexpected character "' + ch + '" at position ' + i, i);
            }
        }

        if (!steps.length) steps.push({ type: 'root' });
        return steps;
    }

    function compileFilter(exprText) {
        let i = 0;
        const text = exprText;

        function fail(message) {
            throw new JsonPathError(message + ' (in filter "' + exprText + '")', 0);
        }

        function skipSpace() {
            while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++;
        }

        function peek() { skipSpace(); return text[i]; }

        function parsePrimary() {
            skipSpace();
            const ch = text[i];
            if (ch === undefined) fail('Unexpected end of filter');
            if (ch === '(') {
                i++;
                const inner = parseOr();
                if (text[i] !== ')') fail('Expected )');
                i++;
                return inner;
            }
            if (ch === '!') { i++; return { type: 'not', expr: parsePrimary() }; }
            if (ch === '@') {
                i++;
                const path = parseRefPath();
                return { type: 'ref', path: path };
            }
            if (ch === "'" || ch === '"') {
                const quote = ch;
                i++;
                let out = '';
                while (i < text.length && text[i] !== quote) {
                    if (text[i] === '\\' && i + 1 < text.length) { out += text[i + 1]; i += 2; continue; }
                    out += text[i++];
                }
                if (i >= text.length) fail('Unterminated string');
                i++;
                return { type: 'literal', value: out };
            }
            if (ch === '-' || (ch >= '0' && ch <= '9')) {
                const start = i;
                if (ch === '-') i++;
                while (i < text.length && ((text[i] >= '0' && text[i] <= '9') || text[i] === '.')) i++;
                return { type: 'literal', value: Number(text.slice(start, i)) };
            }
            if (text.slice(i, i + 4) === 'true') { i += 4; return { type: 'literal', value: true }; }
            if (text.slice(i, i + 5) === 'false') { i += 5; return { type: 'literal', value: false }; }
            if (text.slice(i, i + 4) === 'null') { i += 4; return { type: 'literal', value: null }; }
            fail('Unexpected token at "' + text.slice(i, i + 10) + '"');
        }

        function parseRefPath() {
            const steps = [];
            while (true) {
                if (text[i] === '.') {
                    if (text[i + 1] === '.') { i += 2; steps.push({ type: 'descend', name: readName() }); }
                    else { i++; steps.push({ type: 'child', name: readName() }); }
                } else if (text[i] === '[') {
                    i++;
                    skipSpace();
                    if (text[i] === '*') {
                        i++;
                        if (text[i] !== ']') fail('Expected ]');
                        i++;
                        steps.push({ type: 'wildcard' });
                    } else if (text[i] === "'" || text[i] === '"') {
                        steps.push({ type: 'child', name: readBracketName() });
                    } else {
                        const start = i;
                        while (i < text.length && text[i] >= '0' && text[i] <= '9') i++;
                        if (i === start) fail('Expected index');
                        steps.push({ type: 'index', index: Number(text.slice(start, i)) });
                        if (text[i] !== ']') fail('Expected ]');
                        i++;
                    }
                } else {
                    break;
                }
            }
            return steps;
        }

        function readName() {
            const start = i;
            if (i < text.length && isIdentStart(text[i])) {
                while (i < text.length && isIdentPart(text[i])) i++;
                return text.slice(start, i);
            }
            fail('Expected a name');
        }

        function readBracketName() {
            const quote = text[i++];
            let out = '';
            while (i < text.length && text[i] !== quote) {
                if (text[i] === '\\' && i + 1 < text.length) { out += text[i + 1]; i += 2; continue; }
                out += text[i++];
            }
            if (i >= text.length) fail('Unterminated string');
            i++;
            if (text[i] !== ']') fail('Expected ]');
            i++;
            return out;
        }

        function parseComparison() {
            const left = parsePrimary();
            skipSpace();
            const ops = ['==', '!=', '<=', '>=', '<', '>'];
            for (let k = 0; k < ops.length; k++) {
                if (text.slice(i, i + ops[k].length) === ops[k]) {
                    i += ops[k].length;
                    const right = parsePrimary();
                    return { type: 'binary', op: ops[k], left: left, right: right };
                }
            }
            return left;
        }

        function parseAnd() {
            let left = parseComparison();
            while (text.slice(i, i + 2) === '&&') {
                i += 2;
                const right = parseComparison();
                left = { type: 'binary', op: '&&', left: left, right: right };
            }
            return left;
        }

        function parseOr() {
            let left = parseAnd();
            while (text.slice(i, i + 2) === '||') {
                i += 2;
                const right = parseAnd();
                left = { type: 'binary', op: '||', left: left, right: right };
            }
            return left;
        }

        const ast = parseOr();
        skipSpace();
        if (i < text.length) fail('Trailing characters "' + text.slice(i) + '"');
        return ast;
    }

    function readPathAt(node, steps) {
        let current = node;
        for (let k = 0; k < steps.length; k++) {
            const step = steps[k];
            if (current === undefined || current === null) return undefined;
            if (step.type === 'child') {
                if (Array.isArray(current)) return undefined;
                if (typeof current !== 'object') return undefined;
                current = current[step.name];
            } else if (step.type === 'index') {
                if (!Array.isArray(current)) return undefined;
                const idx = step.index < 0 ? current.length + step.index : step.index;
                current = current[idx];
            } else if (step.type === 'wildcard') {
                return current;
            } else if (step.type === 'descend') {
                const found = [];
                (function walk(n) {
                    if (n === null || typeof n !== 'object') return;
                    if (!Array.isArray(n) && Object.prototype.hasOwnProperty.call(n, step.name)) {
                        found.push(n[step.name]);
                    }
                    if (Array.isArray(n)) n.forEach(walk);
                    else Object.keys(n).forEach((key) => walk(n[key]));
                })(current);
                return found;
            } else if (step.type === 'filter') {
                if (!Array.isArray(current)) return undefined;
                const ast = compileFilter(step.expr);
                current = current.filter((el) => evalFilter(ast, el));
            }
        }
        return current;
    }

    function evalFilter(ast, element) {
        switch (ast.type) {
            case 'literal':
                return ast.value;
            case 'ref':
                return readPathAt(element, ast.path);
            case 'not':
                return !evalFilter(ast.expr, element);
            case 'binary': {
                if (ast.op === '&&') return !!evalFilter(ast.left, element) && !!evalFilter(ast.right, element);
                if (ast.op === '||') return !!evalFilter(ast.left, element) || !!evalFilter(ast.right, element);
                const left = evalFilter(ast.left, element);
                const right = evalFilter(ast.right, element);
                if (ast.op === '==') return looseEqual(left, right);
                if (ast.op === '!=') return !looseEqual(left, right);
                if (left === undefined || right === undefined || left === null || right === null) return false;
                if (ast.op === '<') return left < right;
                if (ast.op === '<=') return left <= right;
                if (ast.op === '>') return left > right;
                return left >= right;
            }
            default:
                return false;
        }
    }

    function looseEqual(a, b) {
        if (a === b) return true;
        if (a === null || b === null || a === undefined || b === undefined) return false;
        if (typeof a === 'number' && typeof b === 'string') return String(a) === b;
        if (typeof a === 'string' && typeof b === 'number') return a === String(b);
        return false;
    }

    function collectMatches(root, steps) {
        let current = [root];
        let projected = false;

        for (let k = 0; k < steps.length; k++) {
            const step = steps[k];
            if (step.type === 'root') continue;
            const next = [];
            for (let m = 0; m < current.length; m++) {
                const value = current[m];
                if (value === undefined || value === null) continue;
                if (step.type === 'wildcard') {
                    if (Array.isArray(value) && !projected) {
                        value.forEach((v) => next.push(v));
                        projected = true;
                    } else if (Array.isArray(value)) {
                        value.forEach((v) => next.push(v));
                    } else if (typeof value === 'object') {
                        Object.keys(value).forEach((key) => next.push(value[key]));
                    }
                    continue;
                }
                if (step.type === 'descend') {
                    (function walk(n) {
                        if (n === null || typeof n !== 'object') return;
                        if (Array.isArray(n)) { n.forEach(walk); return; }
                        Object.keys(n).forEach((key) => {
                            if (key === step.name) next.push(n[key]);
                            walk(n[key]);
                        });
                    })(value);
                    projected = true;
                    continue;
                }
                if (step.type === 'filter') {
                    if (Array.isArray(value)) {
                        const ast = compileFilter(step.expr);
                        value.forEach((el) => { if (evalFilter(ast, el)) next.push(el); });
                        projected = true;
                    }
                    continue;
                }
                if (Array.isArray(value) && !projected && step.type === 'index') {
                    const idx = step.index < 0 ? value.length + step.index : step.index;
                    if (idx >= 0 && idx < value.length) next.push(value[idx]);
                    continue;
                }
                if (Array.isArray(value)) {
                    value.forEach((el) => {
                        const got = applySimple(el, step);
                        if (got !== undefined) next.push(got);
                    });
                    projected = true;
                    continue;
                }
                if (typeof value === 'object') {
                    const got = applySimple(value, step);
                    if (got !== undefined) next.push(got);
                    continue;
                }
            }
            current = next;
            if (step.type === 'wildcard' || step.type === 'filter' || step.type === 'descend') projected = true;
        }
        return current;
    }

    function applySimple(value, step) {
        if (value === undefined || value === null) return undefined;
        if (step.type === 'child') {
            if (typeof value !== 'object' || Array.isArray(value)) return undefined;
            return value[step.name];
        }
        if (step.type === 'index') {
            if (!Array.isArray(value)) return undefined;
            const idx = step.index < 0 ? value.length + step.index : step.index;
            return value[idx];
        }
        return undefined;
    }

    window.JSONPathEngine = {
        parse: parseJsonPath,
        collect: collectMatches,
        readPath: readPathAt,
        Error: JsonPathError
    };
})();
