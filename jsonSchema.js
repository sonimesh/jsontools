// JSON Schema Validator — a dependency-free validator implementing a practical
// subset of JSON Schema (draft-04/06/07/2020-12 keywords). Everything runs in
// the browser; the schema and data are never sent anywhere.
(function () {
    function typeOf(value) {
        if (value === null) return 'null';
        if (Array.isArray(value)) return 'array';
        if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
        return typeof value;
    }

    function matchesType(value, type) {
        switch (type) {
            case 'null': return value === null;
            case 'boolean': return typeof value === 'boolean';
            case 'string': return typeof value === 'string';
            case 'number': return typeof value === 'number' && isFinite(value);
            case 'integer': return typeof value === 'number' && Number.isInteger(value);
            case 'array': return Array.isArray(value);
            case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
            default: return false;
        }
    }

    function deepEqual(a, b) {
        if (a === b) return true;
        if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
        if (Array.isArray(a) !== Array.isArray(b)) return false;
        if (Array.isArray(a)) {
            if (a.length !== b.length) return false;
            for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
            return true;
        }
        const ka = Object.keys(a);
        const kb = Object.keys(b);
        if (ka.length !== kb.length) return false;
        for (const k of ka) {
            if (!Object.prototype.hasOwnProperty.call(b, k) || !deepEqual(a[k], b[k])) return false;
        }
        return true;
    }

    function joinProp(path, key) {
        return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)
            ? path + '.' + key
            : path + '[' + JSON.stringify(key) + ']';
    }

    function unescapePointer(token) {
        return token.replace(/~1/g, '/').replace(/~0/g, '~');
    }

    function resolveRef(ref, root) {
        if (typeof ref !== 'string') return null;
        if (ref === '#') return root;
        if (ref.charAt(0) !== '#') return null;
        const pointer = ref.slice(1);
        if (pointer === '') return root;
        if (pointer.charAt(0) !== '/') return null;
        const parts = pointer.slice(1).split('/').map(unescapePointer);
        let cur = root;
        for (const part of parts) {
            if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, part)) {
                cur = cur[part];
            } else {
                return null;
            }
        }
        return cur;
    }

    function isValidDate(str) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
        if (!m) return false;
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
    }

    function checkFormat(format, value) {
        switch (format) {
            case 'email':
                return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'must be a valid email address';
            case 'uri':
            case 'uri-reference':
            case 'url':
                return /^[a-z][a-z0-9+.-]*:/i.test(value) ? null : 'must be a valid URI';
            case 'uuid':
                return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? null : 'must be a valid UUID';
            case 'date':
                return isValidDate(value) ? null : 'must be a valid date (YYYY-MM-DD)';
            case 'date-time':
                return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value) && !isNaN(new Date(value).getTime())
                    ? null : 'must be a valid date-time';
            case 'time':
                return /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-][0-2]\d:[0-5]\d)?$/.test(value) ? null : 'must be a valid time';
            case 'ipv4':
                return /^(\d{1,3}\.){3}\d{1,3}$/.test(value) && value.split('.').every(n => +n <= 255) ? null : 'must be a valid IPv4 address';
            case 'ipv6':
                return /^[0-9a-f:]+$/i.test(value) && value.indexOf(':') !== -1 ? null : 'must be a valid IPv6 address';
            case 'hostname':
                return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i.test(value) ? null : 'must be a valid hostname';
            default:
                return null;
        }
    }

    function validateNode(value, schema, path, ctx, errors) {
        if (schema === true || schema === undefined || schema === null) return;
        if (schema === false) {
            errors.push({ path, message: 'is not allowed (schema is false)' });
            return;
        }
        if (typeof schema !== 'object' || Array.isArray(schema)) return;
        if (ctx.depth >= 200 || errors.length >= ctx.maxErrors) return;

        ctx.depth++;
        try {
            if (typeof schema.$ref === 'string') {
                const resolved = resolveRef(schema.$ref, ctx.root);
                if (resolved === null) {
                    errors.push({ path, message: 'cannot resolve $ref "' + schema.$ref + '"' });
                    return;
                }
                const key = schema.$ref + '|' + path;
                if (ctx.refStack.has(key)) return;
                ctx.refStack.add(key);
                try {
                    validateNode(value, resolved, path, ctx, errors);
                } finally {
                    ctx.refStack.delete(key);
                }
                return;
            }

            if (schema.type !== undefined) {
                const types = Array.isArray(schema.type) ? schema.type : [schema.type];
                if (!types.some(t => matchesType(value, t))) {
                    errors.push({ path, message: 'expected ' + types.join(' or ') + ', got ' + typeOf(value) });
                }
            }

            if (Array.isArray(schema.enum) && !schema.enum.some(e => deepEqual(e, value))) {
                errors.push({ path, message: 'must be one of ' + JSON.stringify(schema.enum) });
            }

            if (Object.prototype.hasOwnProperty.call(schema, 'const') && !deepEqual(schema.const, value)) {
                errors.push({ path, message: 'must equal ' + JSON.stringify(schema.const) });
            }

            if (Array.isArray(schema.allOf)) {
                schema.allOf.forEach(sub => validateNode(value, sub, path, ctx, errors));
            }

            if (Array.isArray(schema.anyOf)) {
                const ok = schema.anyOf.some(sub => passes(value, sub, path, ctx));
                if (!ok) errors.push({ path, message: 'does not match any of the ' + schema.anyOf.length + ' allowed schemas' });
            }

            if (Array.isArray(schema.oneOf)) {
                const count = schema.oneOf.filter(sub => passes(value, sub, path, ctx)).length;
                if (count === 0) errors.push({ path, message: 'does not match any of the ' + schema.oneOf.length + ' allowed schemas' });
                else if (count > 1) errors.push({ path, message: 'matches ' + count + ' schemas; expected exactly one' });
            }

            if (schema.not !== undefined && passes(value, schema.not, path, ctx)) {
                errors.push({ path, message: 'must not match the "not" schema' });
            }

            if (schema.if !== undefined) {
                if (passes(value, schema.if, path, ctx)) {
                    if (schema.then !== undefined) validateNode(value, schema.then, path, ctx, errors);
                } else if (schema.else !== undefined) {
                    validateNode(value, schema.else, path, ctx, errors);
                }
            }

            if (typeof value === 'string') {
                const len = Array.from(value).length;
                if (typeof schema.minLength === 'number' && len < schema.minLength) {
                    errors.push({ path, message: 'must be at least ' + schema.minLength + ' characters' });
                }
                if (typeof schema.maxLength === 'number' && len > schema.maxLength) {
                    errors.push({ path, message: 'must be at most ' + schema.maxLength + ' characters' });
                }
                if (typeof schema.pattern === 'string') {
                    try {
                        if (!new RegExp(schema.pattern).test(value)) {
                            errors.push({ path, message: 'must match pattern /' + schema.pattern + '/' });
                        }
                    } catch (e) {
                        errors.push({ path, message: 'schema has an invalid pattern: ' + schema.pattern });
                    }
                }
                if (typeof schema.format === 'string') {
                    const msg = checkFormat(schema.format, value);
                    if (msg) errors.push({ path, message: msg });
                }
            }

            if (typeof value === 'number') {
                if (typeof schema.minimum === 'number') {
                    if (schema.exclusiveMinimum === true ? value <= schema.minimum : value < schema.minimum) {
                        errors.push({ path, message: 'must be ' + (schema.exclusiveMinimum === true ? '>' : '>=') + ' ' + schema.minimum });
                    }
                }
                if (typeof schema.maximum === 'number') {
                    if (schema.exclusiveMaximum === true ? value >= schema.maximum : value > schema.maximum) {
                        errors.push({ path, message: 'must be ' + (schema.exclusiveMaximum === true ? '<' : '<=') + ' ' + schema.maximum });
                    }
                }
                if (typeof schema.exclusiveMinimum === 'number' && value <= schema.exclusiveMinimum) {
                    errors.push({ path, message: 'must be > ' + schema.exclusiveMinimum });
                }
                if (typeof schema.exclusiveMaximum === 'number' && value >= schema.exclusiveMaximum) {
                    errors.push({ path, message: 'must be < ' + schema.exclusiveMaximum });
                }
                if (typeof schema.multipleOf === 'number' && schema.multipleOf > 0) {
                    const q = value / schema.multipleOf;
                    if (Math.abs(q - Math.round(q)) > 1e-9) {
                        errors.push({ path, message: 'must be a multiple of ' + schema.multipleOf });
                    }
                }
            }

            if (Array.isArray(value)) {
                if (schema.items !== undefined) {
                    if (Array.isArray(schema.items)) {
                        schema.items.forEach((sub, i) => {
                            if (i < value.length) validateNode(value[i], sub, path + '[' + i + ']', ctx, errors);
                        });
                        if (schema.additionalItems === false && value.length > schema.items.length) {
                            errors.push({ path, message: 'must not have more than ' + schema.items.length + ' items' });
                        } else if (schema.additionalItems && typeof schema.additionalItems === 'object') {
                            for (let i = schema.items.length; i < value.length; i++) {
                                validateNode(value[i], schema.additionalItems, path + '[' + i + ']', ctx, errors);
                            }
                        }
                    } else {
                        value.forEach((item, i) => validateNode(item, schema.items, path + '[' + i + ']', ctx, errors));
                    }
                }
                if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
                    errors.push({ path, message: 'must have at least ' + schema.minItems + ' items' });
                }
                if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
                    errors.push({ path, message: 'must have at most ' + schema.maxItems + ' items' });
                }
                if (schema.uniqueItems === true) {
                    outer:
                    for (let i = 0; i < value.length; i++) {
                        for (let j = i + 1; j < value.length; j++) {
                            if (deepEqual(value[i], value[j])) {
                                errors.push({ path, message: 'items must be unique (duplicate at indexes ' + i + ' and ' + j + ')' });
                                break outer;
                            }
                        }
                    }
                }
                if (schema.contains !== undefined) {
                    const found = value.some(item => passes(item, schema.contains, path + '[*]', ctx));
                    if (!found) errors.push({ path, message: 'must contain at least one item matching the "contains" schema' });
                }
            }

            if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
                const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
                const patternProps = schema.patternProperties && typeof schema.patternProperties === 'object'
                    ? schema.patternProperties : {};

                if (Array.isArray(schema.required)) {
                    schema.required.forEach(key => {
                        if (!Object.prototype.hasOwnProperty.call(value, key)) {
                            errors.push({ path, message: 'is missing required property "' + key + '"' });
                        }
                    });
                }

                const patterns = [];
                Object.keys(patternProps).forEach(src => {
                    try {
                        patterns.push([new RegExp(src), patternProps[src]]);
                    } catch (e) { /* ignore invalid pattern */ }
                });

                Object.keys(value).forEach(key => {
                    const childPath = joinProp(path, key);
                    let matched = false;
                    if (Object.prototype.hasOwnProperty.call(props, key)) {
                        matched = true;
                        validateNode(value[key], props[key], childPath, ctx, errors);
                    }
                    patterns.forEach(([re, sub]) => {
                        if (re.test(key)) {
                            matched = true;
                            validateNode(value[key], sub, childPath, ctx, errors);
                        }
                    });
                    if (!matched) {
                        if (schema.additionalProperties === false) {
                            errors.push({ path: childPath, message: 'is an additional property that is not allowed' });
                        } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
                            validateNode(value[key], schema.additionalProperties, childPath, ctx, errors);
                        }
                    }
                });

                if (typeof schema.minProperties === 'number' && Object.keys(value).length < schema.minProperties) {
                    errors.push({ path, message: 'must have at least ' + schema.minProperties + ' properties' });
                }
                if (typeof schema.maxProperties === 'number' && Object.keys(value).length > schema.maxProperties) {
                    errors.push({ path, message: 'must have at most ' + schema.maxProperties + ' properties' });
                }

                if (schema.propertyNames !== undefined) {
                    Object.keys(value).forEach(key => {
                        const trial = [];
                        validateNode(key, schema.propertyNames, path + ' (property name)', ctx, trial);
                        if (trial.length) {
                            errors.push({ path: joinProp(path, key), message: 'property name is invalid: ' + trial[0].message });
                        }
                    });
                }
            }
        } finally {
            ctx.depth--;
        }
    }

    function passes(value, schema, path, ctx) {
        const trial = [];
        const before = ctx.depth;
        validateNode(value, schema, path, ctx, trial);
        ctx.depth = before;
        return trial.length === 0;
    }

    function validate(instance, schema) {
        const errors = [];
        const ctx = { root: schema, depth: 0, maxErrors: 1000, refStack: new Set() };
        validateNode(instance, schema, '$', ctx, errors);
        return errors;
    }

    if (typeof window !== 'undefined') window.JsonSchemaValidator = { validate };

    document.addEventListener('DOMContentLoaded', () => {
        const schemaInput = document.getElementById('schema-input');
        const dataInput = document.getElementById('schema-data');
        const validateBtn = document.getElementById('btn-schema-validate');
        const clearBtn = document.getElementById('btn-schema-clear');
        const statusEl = document.getElementById('schema-status');
        const resultsEl = document.getElementById('schema-results');
        if (!schemaInput || !dataInput || !validateBtn || !resultsEl) return;

        function setStatus(message, type) {
            if (!statusEl) return;
            statusEl.textContent = message;
            statusEl.className = 'status-badge' + (type ? ' status-' + type : '');
        }

        function showMessage(text, className) {
            resultsEl.textContent = '';
            const p = document.createElement('p');
            p.className = className;
            p.textContent = text;
            resultsEl.appendChild(p);
        }

        function renderParseError(label, err) {
            setStatus('Invalid ' + label, 'invalid');
            resultsEl.textContent = '';
            const row = document.createElement('div');
            row.className = 'schema-error-item';
            const pathEl = document.createElement('span');
            pathEl.className = 'schema-error-path';
            pathEl.textContent = label;
            const msgEl = document.createElement('span');
            msgEl.className = 'schema-error-msg';
            msgEl.textContent = 'is not valid JSON: ' + err.message;
            row.appendChild(pathEl);
            row.appendChild(msgEl);
            resultsEl.appendChild(row);
        }

        function renderErrors(errors) {
            resultsEl.textContent = '';
            const shown = errors.slice(0, 200);
            shown.forEach(err => {
                const row = document.createElement('div');
                row.className = 'schema-error-item';
                const pathEl = document.createElement('span');
                pathEl.className = 'schema-error-path';
                pathEl.textContent = err.path;
                const msgEl = document.createElement('span');
                msgEl.className = 'schema-error-msg';
                msgEl.textContent = err.message;
                row.appendChild(pathEl);
                row.appendChild(msgEl);
                resultsEl.appendChild(row);
            });
            if (errors.length > shown.length) {
                const more = document.createElement('p');
                more.className = 'schema-more';
                more.textContent = 'Showing first ' + shown.length + ' of ' + errors.length + ' errors.';
                resultsEl.appendChild(more);
            }
        }

        function run() {
            const schemaText = schemaInput.value.trim();
            const dataText = dataInput.value.trim();
            if (!schemaText) {
                setStatus('Schema required', 'invalid');
                showMessage('Enter a JSON Schema to validate against.', 'schema-empty');
                return;
            }
            if (!dataText) {
                setStatus('Data required', 'invalid');
                showMessage('Enter JSON data to validate.', 'schema-empty');
                return;
            }

            let schema;
            try {
                schema = JSON.parse(schemaText);
            } catch (e) {
                renderParseError('Schema', e);
                return;
            }
            let data;
            try {
                data = JSON.parse(dataText);
            } catch (e) {
                renderParseError('Data', e);
                return;
            }

            let errors;
            try {
                errors = validate(data, schema);
            } catch (e) {
                setStatus('Validation error', 'invalid');
                showMessage('Validator error: ' + e.message, 'schema-empty');
                return;
            }

            if (errors.length === 0) {
                setStatus('Valid', 'valid');
                showMessage('The JSON data is valid against the schema.', 'schema-ok');
            } else {
                setStatus(errors.length + (errors.length === 1 ? ' error' : ' errors'), 'invalid');
                renderErrors(errors);
            }
        }

        validateBtn.addEventListener('click', run);

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                schemaInput.value = '';
                dataInput.value = '';
                setStatus('Awaiting Input');
                showMessage('Validation results will appear here.', 'schema-empty');
                schemaInput.focus();
            });
        }

        [schemaInput, dataInput].forEach(el => {
            el.addEventListener('keydown', (e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    run();
                }
            });
        });

        setStatus('Awaiting Input');
    });
})();
