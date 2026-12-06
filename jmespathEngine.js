(function () {
    function JmesPathError(message, position) {
        this.name = 'JmesPathError';
        this.message = message;
        this.position = position;
    }
    JmesPathError.prototype = Object.create(Error.prototype);

    function isIdentStart(ch) {
        return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
    }
    function isIdentPart(ch) {
        return isIdentStart(ch) || (ch >= '0' && ch <= '9');
    }

    function tokenize(input) {
        const tokens = [];
        let i = 0;
        while (i < input.length) {
            const ch = input[i];
            if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue; }
            if (ch === '`') {
                const start = i;
                i++;
                let raw = '';
                while (i < input.length && input[i] !== '`') {
                    if (input[i] === '\\' && input[i + 1] === '`') { raw += '`'; i += 2; continue; }
                    raw += input[i++];
                }
                if (i >= input.length) throw new JmesPathError('Unterminated raw string', start);
                i++;
                tokens.push({ type: 'literal', value: parseLiteral(raw), pos: start });
                continue;
            }
            if (ch === "'" || ch === '"') {
                const start = i;
                const quote = ch;
                i++;
                let out = '';
                while (i < input.length && input[i] !== quote) {
                    if (input[i] === '\\' && i + 1 < input.length) {
                        const next = input[i + 1];
                        out += next === 'n' ? '\n' : next === 't' ? '\t' : next;
                        i += 2;
                        continue;
                    }
                    out += input[i++];
                }
                if (i >= input.length) throw new JmesPathError('Unterminated string', start);
                i++;
                tokens.push({ type: 'string', value: out, pos: start });
                continue;
            }
            if (ch >= '0' && ch <= '9') {
                const start = i;
                while (i < input.length && ((input[i] >= '0' && input[i] <= '9') || input[i] === '.')) i++;
                tokens.push({ type: 'number', value: Number(input.slice(start, i)), pos: start });
                continue;
            }
            if (ch === '-' && input[i + 1] >= '0' && input[i + 1] <= '9') {
                const start = i;
                i++;
                while (i < input.length && ((input[i] >= '0' && input[i] <= '9') || input[i] === '.')) i++;
                tokens.push({ type: 'number', value: Number(input.slice(start, i)), pos: start });
                continue;
            }
            const two = input.slice(i, i + 2);
            if (two === '&&' || two === '||' || two === '==' || two === '!=' || two === '<=' || two === '>=') {
                tokens.push({ type: 'op', value: two, pos: i });
                i += 2;
                continue;
            }
            if (ch === '<' || ch === '>' || ch === '!' || ch === '(' || ch === ')' || ch === ',' ||
                ch === '.' || ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === ':' ||
                ch === '@' || ch === '*' || ch === '?' || ch === '|') {
                tokens.push({ type: ch, value: ch, pos: i });
                i++;
                continue;
            }
            if (isIdentStart(ch)) {
                const start = i;
                while (i < input.length && isIdentPart(input[i])) i++;
                tokens.push({ type: 'ident', value: input.slice(start, i), pos: start });
                continue;
            }
            throw new JmesPathError('Unexpected character "' + ch + '"', i);
        }
        tokens.push({ type: 'eof', value: '', pos: input.length });
        return tokens;
    }

    function parseLiteral(raw) {
        if (raw === 'true') return true;
        if (raw === 'false') return false;
        if (raw === 'null') return null;
        if (raw.trim() !== '' && !isNaN(Number(raw))) return Number(raw);
        if (raw.charAt(0) === '{' || raw.charAt(0) === '[') {
            try { return JSON.parse(raw); } catch (e) { return raw; }
        }
        return raw;
    }

    function parse(input) {
        const tokens = tokenize(input);
        let pos = 0;

        function peek() { return tokens[pos]; }
        function next() { return tokens[pos++]; }
        function at(type, value) {
            const t = tokens[pos];
            if (t.type !== type) return false;
            if (value !== undefined && t.value !== value) return false;
            return true;
        }
        function fail(message) {
            throw new JmesPathError(message + ' (at "' + input.slice(tokens[pos].pos) + '")', tokens[pos].pos);
        }
        function expect(type, value) {
            if (!at(type, value)) fail('Expected ' + (value || type));
            return next();
        }

        function parseExpr() {
            let left = parseOr();
            while (at('|')) {
                next();
                left = { type: 'pipe', left: left, right: parseOr() };
            }
            return left;
        }

        function parseOr() {
            let left = parseAnd();
            while (at('op', '||')) {
                next();
                left = { type: 'binary', op: '||', left: left, right: parseAnd() };
            }
            return left;
        }

        function parseAnd() {
            let left = parseCmp();
            while (at('op', '&&')) {
                next();
                left = { type: 'binary', op: '&&', left: left, right: parseCmp() };
            }
            return left;
        }

        function parseCmp() {
            const left = parsePrimary();
            const ops = ['==', '!=', '<', '<=', '>', '>='];
            if ((at('op') && ops.indexOf(peek().value) !== -1) || at('<') || at('>')) {
                const op = next().value;
                return { type: 'binary', op: op, left: left, right: parsePrimary() };
            }
            return left;
        }

        function parsePrimary() {
            if (at('!')) {
                next();
                return { type: 'not', expr: parsePrimary() };
            }
            if (at('@')) {
                next();
                if (at('.') || at('[')) return { type: 'path', base: 'context', steps: parseSteps() };
                return { type: 'context' };
            }
            if (at('ident')) {
                const name = peek().value;
                if (name === 'true' || name === 'false' || name === 'null') {
                    next();
                    return { type: 'literal', value: name === 'true' ? true : (name === 'false' ? false : null) };
                }
                if (tokens[pos + 1] && tokens[pos + 1].type === '(') {
                    next();
                    next();
                    const args = [];
                    if (!at(')')) {
                        args.push(parseExpr());
                        while (at(',')) { next(); args.push(parseExpr()); }
                    }
                    expect(')');
                    return { type: 'function', name: name, args: args };
                }
                next();
                return { type: 'path', base: 'context', steps: [{ type: 'field', name: name }].concat(parseSteps()) };
            }
            if (at('number') || at('string') || at('literal')) {
                const t = next();
                return { type: 'literal', value: t.value };
            }
            if (at('(')) {
                next();
                const inner = parseExpr();
                expect(')');
                return inner;
            }
            if (at('[')) {
                const after = tokens[pos + 1];
                if (after && (after.type === 'number' || after.type === 'string' ||
                    after.type === '*' || after.type === '?')) {
                    return { type: 'path', base: 'context', steps: parseSteps() };
                }
                next();
                const items = [];
                if (!at(']')) {
                    items.push(parseExpr());
                    while (at(',')) { next(); items.push(parseExpr()); }
                }
                expect(']');
                return { type: 'multiselect-list', items: items };
            }
            if (at('{')) {
                next();
                const pairs = [];
                if (!at('}')) {
                    do {
                        const keyTok = next();
                        if (keyTok.type !== 'ident' && keyTok.type !== 'string') fail('Expected a key');
                        expect(':');
                        pairs.push({ key: keyTok.value, value: parseExpr() });
                    } while (at(',') && (next(), true));
                }
                expect('}');
                return { type: 'multiselect-hash', pairs: pairs };
            }
            fail('Unexpected token "' + peek().value + '"');
        }

        function parseSteps() {
            const steps = [];
            while (true) {
                if (at('.')) {
                    next();
                    if (at('*')) { next(); steps.push({ type: 'wildcard' }); continue; }
                    if (at('ident')) {
                        const name = next().value;
                        if (at('(')) {
                            next();
                            const args = [];
                            if (!at(')')) {
                                args.push(parseExpr());
                                while (at(',')) { next(); args.push(parseExpr()); }
                            }
                            expect(')');
                            steps.push({ type: 'function', name: name, args: args });
                            continue;
                        }
                        steps.push({ type: 'field', name: name });
                        continue;
                    }
                    fail('Expected a field name after .');
                } else if (at('[')) {
                    next();
                    if (at('*')) {
                        next();
                        expect(']');
                        steps.push({ type: 'wildcard' });
                    } else if (at('?')) {
                        next();
                        const filter = parseExpr();
                        expect(']');
                        steps.push({ type: 'filter', expr: filter });
                    } else if (at('number')) {
                        const idx = next().value;
                        expect(']');
                        steps.push({ type: 'index', index: idx });
                    } else if (at('string')) {
                        const name = next().value;
                        expect(']');
                        steps.push({ type: 'field', name: name });
                    } else {
                        fail('Unsupported bracket expression');
                    }
                } else {
                    break;
                }
            }
            return steps;
        }

        const ast = parseExpr();
        if (!at('eof')) fail('Unexpected trailing input');
        return ast;
    }

    const FUNCTIONS = {
        length: (v) => {
            if (typeof v === 'string') return v.length;
            if (Array.isArray(v)) return v.length;
            if (v && typeof v === 'object') return Object.keys(v).length;
            if (v === null || v === undefined) return null;
            return String(v).length;
        },
        keys: (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : null),
        values: (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).map((k) => v[k]) : null),
        sort: (v) => (Array.isArray(v) ? v.slice().sort((a, b) => {
            if (typeof a === 'number' && typeof b === 'number') return a - b;
            return String(a) < String(b) ? -1 : (String(a) > String(b) ? 1 : 0);
        }) : null),
        reverse: (v) => (Array.isArray(v) ? v.slice().reverse() : (typeof v === 'string' ? v.split('').reverse().join('') : null)),
        sum: (v) => (Array.isArray(v) ? v.reduce((acc, x) => acc + (typeof x === 'number' ? x : 0), 0) : null),
        min: (v) => (Array.isArray(v) && v.length ? Math.min.apply(null, v) : null),
        max: (v) => (Array.isArray(v) && v.length ? Math.max.apply(null, v) : null),
        flatten: (v) => {
            if (!Array.isArray(v)) return null;
            const out = [];
            v.forEach((x) => { if (Array.isArray(x)) x.forEach((y) => out.push(y)); else out.push(x); });
            return out;
        },
        contains: (v, needle) => {
            if (typeof v === 'string') return v.indexOf(String(needle)) !== -1;
            if (Array.isArray(v)) return v.some((x) => x === needle);
            return false;
        },
        starts_with: (v, prefix) => typeof v === 'string' && v.indexOf(String(prefix)) === 0,
        ends_with: (v, suffix) => typeof v === 'string' && v.length >= String(suffix).length &&
            v.slice(v.length - String(suffix).length) === String(suffix),
        type: (v) => {
            if (v === null) return 'null';
            if (Array.isArray(v)) return 'array';
            return typeof v;
        },
        not_null: (...vals) => {
            for (let i = 0; i < vals.length; i++) {
                if (vals[i] !== null && vals[i] !== undefined) return vals[i];
            }
            return null;
        }
    };

    function truthy(v) {
        return !!v && v !== 0 && v !== '';
    }

    function compare(op, a, b) {
        if (op === '==') return deepEqual(a, b);
        if (op === '!=') return !deepEqual(a, b);
        if (a === null || b === null || a === undefined || b === undefined) return false;
        if (op === '<') return a < b;
        if (op === '<=') return a <= b;
        if (op === '>') return a > b;
        return a >= b;
    }

    function deepEqual(a, b) {
        if (a === b) return true;
        if (typeof a === 'number' && typeof b === 'number') return a === b;
        if (typeof a !== typeof b) return false;
        if (a === null || b === null) return false;
        if (Array.isArray(a) && Array.isArray(b)) {
            return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
        }
        if (typeof a === 'object') {
            const ka = Object.keys(a);
            const kb = Object.keys(b);
            return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
        }
        return false;
    }

    function singleStep(node, step, context) {
        if (node === null || node === undefined) return undefined;
        if (step.type === 'field') {
            if (Array.isArray(node)) {
                const out = [];
                node.forEach((el) => {
                    if (el !== null && typeof el === 'object' && Object.prototype.hasOwnProperty.call(el, step.name)) {
                        out.push(el[step.name]);
                    }
                });
                return out;
            }
            if (typeof node === 'object') {
                return Object.prototype.hasOwnProperty.call(node, step.name) ? node[step.name] : undefined;
            }
            return undefined;
        }
        if (step.type === 'index') {
            if (!Array.isArray(node)) return undefined;
            const idx = step.index < 0 ? node.length + step.index : step.index;
            return idx >= 0 && idx < node.length ? node[idx] : undefined;
        }
        if (step.type === 'wildcard') {
            if (Array.isArray(node)) return node.slice();
            if (typeof node === 'object') return Object.keys(node).map((key) => node[key]);
            return undefined;
        }
        if (step.type === 'filter') {
            if (!Array.isArray(node)) return undefined;
            return node.filter((el) => truthy(evaluate(step.expr, el)));
        }
        void context;
        return undefined;
    }

    function applySteps(value, steps, context) {
        let current = value;
        let projected = false;

        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];

            if (step.type === 'function') {
                const fn = FUNCTIONS[step.name];
                if (!fn) throw new JmesPathError('Unknown function "' + step.name + '"', 0);
                current = fn.apply(null, step.args.map((arg) => evaluate(arg, current)));
                projected = false;
                continue;
            }

            if (projected) {
                const source = Array.isArray(current) ? current : [];
                const out = [];
                for (let k = 0; k < source.length; k++) {
                    const r = singleStep(source[k], step, context);
                    if (r !== undefined) out.push(r);
                }
                current = out;
                projected = true;
                continue;
            }

            if (step.type === 'wildcard' || step.type === 'filter') {
                current = singleStep(current, step, context);
                projected = true;
                continue;
            }

            if (step.type === 'field' && Array.isArray(current)) {
                current = singleStep(current, step, context);
                projected = true;
                continue;
            }

            current = singleStep(current, step, context);
            projected = false;
        }
        return current;
    }

    function evaluate(ast, context) {
        switch (ast.type) {
            case 'literal':
                return ast.value;
            case 'context':
                return context;
            case 'pipe':
                return evaluate(ast.right, evaluate(ast.left, context));
            case 'path':
                if (ast.base === 'context') return applySteps(context, ast.steps, context);
                return applySteps(null, ast.steps, context);
            case 'not':
                return !truthy(evaluate(ast.expr, context));
            case 'binary': {
                if (ast.op === '&&') {
                    const left = evaluate(ast.left, context);
                    return truthy(left) ? evaluate(ast.right, context) : left;
                }
                if (ast.op === '||') {
                    const left = evaluate(ast.left, context);
                    return truthy(left) ? left : evaluate(ast.right, context);
                }
                return compare(ast.op, evaluate(ast.left, context), evaluate(ast.right, context));
            }
            case 'function': {
                const fn = FUNCTIONS[ast.name];
                if (!fn) throw new JmesPathError('Unknown function "' + ast.name + '"', 0);
                return fn.apply(null, ast.args.map((a) => evaluate(a, context)));
            }
            case 'multiselect-list':
                return ast.items.map((item) => evaluate(item, context));
            case 'multiselect-hash': {
                const out = {};
                ast.pairs.forEach((pair) => { out[pair.key] = evaluate(pair.value, context); });
                return out;
            }
            default:
                throw new JmesPathError('Unsupported expression', 0);
        }
    }

    function search(input, expression) {
        const ast = parse(expression);
        return evaluate(ast, input);
    }

    window.JmesPathEngine = { parse: parse, search: search, Error: JmesPathError, functions: Object.keys(FUNCTIONS) };
})();
