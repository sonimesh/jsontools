// JSON Flatten & Unflatten Logic
document.addEventListener('DOMContentLoaded', () => {
    const inputArea = document.getElementById('flatten-input');
    const outputArea = document.getElementById('flatten-output');
    const btnFlatten = document.getElementById('btn-do-flatten');
    const btnUnflatten = document.getElementById('btn-do-unflatten');
    const btnClear = document.getElementById('btn-flatten-clear');
    const btnCopy = document.getElementById('btn-flatten-copy');



    function doFlatten(obj, prefix = '', res = {}, pathSet = new Set()) {
        if (typeof obj === 'object' && obj !== null) {
            if (pathSet.has(obj)) throw new Error("Cyclic reference detected.");
            pathSet.add(obj);
        }
        for (const [key, val] of Object.entries(obj)) {
            const propName = prefix ? `${prefix}.${key}` : key;
            if (typeof val === 'object' && val !== null && Object.keys(val).length > 0) {
                doFlatten(val, propName, res, new Set(pathSet));
            } else if (typeof val === 'object' && val !== null && Object.keys(val).length === 0) {
                // Preserve empty objects and arrays explicitly
                res[propName] = val;
            } else {
                res[propName] = val;
            }
        }
        return res;
    }

    function doUnflatten(data) {
        if (Object(data) !== data || Array.isArray(data)) return data;
        const result = {};
        for (const key in data) {
            const keys = key.split('.');
            keys.reduce((acc, currentKey, index) => {
                if (index === keys.length - 1) {
                    acc[currentKey] = data[key];
                    return acc;
                }
                
                // Smart array vs object index detector
                const nextKeyIsNumeric = /^\d+$/.test(keys[index + 1]);
                
                if (!acc[currentKey]) {
                    acc[currentKey] = nextKeyIsNumeric ? [] : {};
                }
                return acc[currentKey];
            }, result);
        }
        return result;
    }

    btnFlatten.addEventListener('click', () => {
        const rawJson = inputArea.value.trim();
        if (!rawJson) {
            UIUtils.updateStatus('flatten-status', 'Empty Input', '');
            return;
        }

        try {
            const parsed = JSON.parse(rawJson);
            const flattened = doFlatten(parsed);
            outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(JSON.stringify(flattened, null, 2))}</code>`;
            UIUtils.updateStatus('flatten-status', 'Flattened Successfully', 'valid');
        } catch (e) {
            outputArea.innerHTML = `<code><span class="json-null">Error: Failed to process</span>\n${e.message}</code>`;
            UIUtils.updateStatus('flatten-status', 'Invalid Data', 'invalid');
        }
    });

    btnUnflatten.addEventListener('click', () => {
        const rawJson = inputArea.value.trim();
        if (!rawJson) {
            UIUtils.updateStatus('flatten-status', 'Empty Input', '');
            return;
        }

        try {
            const parsed = JSON.parse(rawJson);
            const unflattened = doUnflatten(parsed);
            outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(JSON.stringify(unflattened, null, 2))}</code>`;
            UIUtils.updateStatus('flatten-status', 'Unflattened Successfully', 'valid');
        } catch (e) {
            outputArea.innerHTML = `<code><span class="json-null">Error: Failed to process</span>\n${e.message}</code>`;
            UIUtils.updateStatus('flatten-status', 'Invalid Data', 'invalid');
        }
    });

    btnClear.addEventListener('click', () => {
        inputArea.value = '';
        outputArea.innerHTML = '<code></code>';
        UIUtils.updateStatus('flatten-status', 'Awaiting Input', '');
    });

    btnCopy.addEventListener('click', () => {
        const dummy = document.createElement('div');
        dummy.innerHTML = outputArea.innerHTML;
        UIUtils.copyToClipboard(dummy.textContent || dummy.innerText || '', btnCopy);
    });
});
